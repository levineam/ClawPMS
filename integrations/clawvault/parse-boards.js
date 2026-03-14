#!/usr/bin/env node
/**
 * parse-boards.js — ClawVault PMS Board Parser
 *
 * Reads PMS board markdown files from a directory and outputs structured
 * JSON state to stdout. Zero external dependencies — just Node.js built-ins.
 *
 * Usage:
 *   node parse-boards.js /path/to/your/notes
 *   node parse-boards.js /path/to/your/notes > state.json
 *
 * Finds all .md files with "Board" in the name (case-insensitive) that have
 * `status: active` in their frontmatter, then extracts:
 *   - working_on  : tasks currently in progress
 *   - blocked     : items blocking progress
 *   - decisions   : recent decisions with dates
 *   - next        : next task ready to start
 */

'use strict';

const fs = require('fs');
const path = require('path');

// ── helpers ───────────────────────────────────────────────────────────────────

function parseFrontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const fm = {};
  for (const line of m[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx > 0) fm[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return fm;
}

function isActiveBoard(md) {
  return parseFrontmatter(md).status === 'active';
}

/** Strip Obsidian [[wiki-links]] down to plain text. */
const stripWiki = s => s.replace(/\[\[([^\]]+)\]\]/g, '$1').trim();

/** True for separator rows, column headers, and other non-task lines. */
const isHeaderOrSep = s => /^[-|:]+$/.test(s) || /^(Task|#|Date|Decision|ID|Blocker)/i.test(s);

// ── extractors ────────────────────────────────────────────────────────────────

/**
 * Extract the content of a named section (## Heading ... until next ## or EOF).
 * Returns the content string, or null if the section is not found.
 */
function extractSection(md, headingPattern) {
  // Try section followed by another ## heading
  const withNext = md.match(new RegExp(`^##\\s+${headingPattern}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s)`, 'm'));
  if (withNext) return withNext[1];
  // Fall back: section runs to end of file
  const toEof = md.match(new RegExp(`^##\\s+${headingPattern}[^\\n]*\\n([\\s\\S]*)`, 'm'));
  return toEof ? toEof[1] : null;
}

/**
 * Pull tasks currently in progress.
 * Handles two formats:
 *   1. Table rows containing "In Progress" or 🔄
 *   2. Unchecked checkboxes under a "## In Progress" section heading
 */
function extractInProgressTasks(md) {
  const tasks = [];

  // Format 1: table rows with status column containing "In Progress" or 🔄
  for (const row of (md.match(/\|[^|]*\|[^|]*\|[^|]*\|/g) || [])) {
    if (/In\s*Progress|🔄/i.test(row)) {
      const name = (row.split('|').map(c => c.trim()).filter(Boolean)[0] || '');
      if (name && !isHeaderOrSep(name)) tasks.push(stripWiki(name));
    }
  }

  // Format 2: bullet/checkbox items under "## In Progress" section
  const secContent = extractSection(md, 'In\\s+Progress');
  if (secContent) {
    for (const line of secContent.split('\n')) {
      if (/^\|/.test(line.trim())) continue; // skip table rows (already handled above)
      const b = line.match(/^\s*-\s+\[\s\]\s+\*?\*?(.+?)\*?\*?\s*(?:—.*)?$/);
      if (b) tasks.push(stripWiki(b[1].replace(/\*\*/g, '').trim()));
    }
  }

  return [...new Set(tasks)];
}

/**
 * Pull blocker items.
 * Handles two formats:
 *   1. Table rows in a "## Blockers" section (original Jarvis format)
 *   2. Unchecked checkboxes under "## Blocked" section (board template format)
 */
function extractBlockers(md) {
  // Format 1: table-based ## Blockers section
  const tableContent = extractSection(md, 'Blockers?');
  if (tableContent) {
    const blockers = [];
    for (const row of (tableContent.match(/\|[^|]+\|[^|]+\|[^|]+\|[^|]+\|/g) || [])) {
      const cells = row.split('|').map(c => c.trim()).filter(Boolean);
      if (cells.length >= 2 && !isHeaderOrSep(cells[0])) {
        const b = stripWiki(cells[1] || cells[0]);
        if (b && !isHeaderOrSep(b)) blockers.push(b);
      }
    }
    const tableBlockers = blockers.filter(b => !/no\s+(code\s+)?blocker/i.test(b));
    if (tableBlockers.length) return tableBlockers;
  }

  // Format 2: checkbox-based ## Blocked section (PMS board template)
  const checkContent = extractSection(md, 'Blocked');
  if (!checkContent) return [];
  const blockers = [];
  for (const line of checkContent.split('\n')) {
    const b = line.match(/^\s*-\s+\[\s\]\s+(.+)/);
    if (b) {
      const text = stripWiki(b[1].replace(/\*\*/g, '').trim());
      if (text && !/no\s+(code\s+)?blocker/i.test(text)) blockers.push(text);
    }
  }
  return blockers;
}

/**
 * Pull recent decisions with dates.
 * Handles both "## Decisions" and "## Decision Log" section names.
 * Returns the 5 most recent entries: [{ date, decision }]
 */
function extractDecisions(md) {
  const secContent = extractSection(md, 'Decision(?:s|\\s+Log)?');
  if (!secContent) return [];
  const decisions = [];
  for (const row of (secContent.match(/\|[^|]+\|[^|]+\|[^|]+\|/g) || [])) {
    const cells = row.split('|').map(c => c.trim()).filter(Boolean);
    if (
      cells.length >= 2 &&
      !isHeaderOrSep(cells[0]) &&
      /^\d{4}-\d{2}-\d{2}$/.test(cells[0])
    ) {
      decisions.push({ date: cells[0], decision: stripWiki(cells[1]) });
    }
  }
  return decisions.slice(-5);
}

/**
 * Find the next task ready to start.
 * Checks in order:
 *   1. An explicit **Next:** marker anywhere in the doc
 *   2. Table rows with "Ready" / "To Do" status
 *   3. First unchecked item in a "## Backlog" section
 */
function extractNextTask(md) {
  // 1. Explicit **Next:** marker
  const nextMatch = md.match(/\*\*Next:\*\*\s*(.+)/i);
  if (nextMatch) return stripWiki(nextMatch[1]);

  // 2. Table row with Ready/To Do status
  for (const row of (md.match(/\|[^|]*\|[^|]*\|[^|]*\|/g) || [])) {
    if (
      /⏸️\s*(Next|Ready)|To\s*Do|Ready/i.test(row) &&
      !/In\s*Progress|Done|✅|Waiting/i.test(row)
    ) {
      const name = (row.split('|').map(c => c.trim()).filter(Boolean)[0] || '');
      if (name && !isHeaderOrSep(name)) return stripWiki(name);
    }
  }

  // 3. First unchecked item in ## Backlog
  const backlogContent = extractSection(md, 'Backlog');
  if (backlogContent) {
    for (const line of backlogContent.split('\n')) {
      const b = line.match(/^\s*-\s+\[\s\]\s+\*?\*?(.+?)\*?\*?\s*(?:—.*)?$/);
      if (b) return stripWiki(b[1].replace(/\*\*/g, '').trim());
    }
  }

  return null;
}

// ── file discovery ────────────────────────────────────────────────────────────

/**
 * Recursively find all .md files with "Board" in the filename.
 */
function findBoardFiles(dir) {
  const results = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results; // skip unreadable dirs
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findBoardFiles(fullPath));
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.md') &&
      /board/i.test(entry.name)
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

// ── board parsing ─────────────────────────────────────────────────────────────

/**
 * Parse a single board file. Returns null if not active or unreadable.
 */
function parseBoard(boardPath) {
  try {
    const md = fs.readFileSync(boardPath, 'utf8');
    if (!isActiveBoard(md)) return null;
    return {
      board: path.basename(boardPath, '.md'),
      path: boardPath,
      working_on: extractInProgressTasks(md),
      blocked: extractBlockers(md),
      decisions: extractDecisions(md),
      next: extractNextTask(md),
    };
  } catch {
    return null;
  }
}

// ── main ──────────────────────────────────────────────────────────────────────

function main() {
  const notesDir = process.argv[2];

  if (!notesDir) {
    process.stderr.write('Usage: node parse-boards.js /path/to/notes\n');
    process.exit(1);
  }

  const resolvedDir = path.resolve(notesDir);

  if (!fs.existsSync(resolvedDir)) {
    process.stderr.write(`Directory not found: ${resolvedDir}\n`);
    process.exit(1);
  }

  const boardPaths = findBoardFiles(resolvedDir);
  const boards = [];
  const allWorkingOn = [];
  const allBlocked = [];
  const allDecisions = [];
  let firstNext = null;

  for (const bp of boardPaths) {
    const parsed = parseBoard(bp);
    if (!parsed) continue;

    boards.push(parsed);

    for (const task of parsed.working_on) {
      allWorkingOn.push(`[${parsed.board}] ${task}`);
    }
    for (const b of parsed.blocked) {
      allBlocked.push(`[${parsed.board}] ${b}`);
    }
    for (const d of parsed.decisions) {
      allDecisions.push({ ...d, board: parsed.board });
    }
    if (!firstNext && parsed.next) {
      firstNext = `[${parsed.board}] ${parsed.next}`;
    }
  }

  const recentDecisions = allDecisions
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-5)
    .map(d => `[${d.date}] ${d.decision} (${d.board})`);

  const output = {
    working_on: allWorkingOn,
    blocked: allBlocked,
    decisions: recentDecisions,
    next: firstNext,
    updated_at: new Date().toISOString(),
    boards_parsed: boards.length,
    boards: boards.map(b => ({ board: b.board, path: b.path })),
  };

  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
}

main();
