# ClawVault Integration

**Parse PMS board markdown files into structured JSON state. Zero dependencies.**

---

## What is ClawVault?

ClawVault is the bridge between your PMS board documents and your AI assistant's working memory.

Instead of asking your AI to re-read every board file at the start of every session, ClawVault does a single structured pass across all active boards and produces one clean JSON snapshot:

- What's in progress right now
- What's blocking progress
- What decisions have been made recently
- What task is ready to start next

Your AI reads the JSON instead of raw markdown — less noise, faster context loading, consistent shape.

---

## The Script

`parse-boards.js` is a standalone Node.js script that:

1. Recursively scans a directory for `*Board*.md` / `*board*.md` files
2. Skips boards where `status` is not `active` in the frontmatter
3. Parses each active board and extracts the four key state fields
4. Outputs a single JSON object to stdout

**Zero external dependencies.** Just Node.js `fs` and `path`.

---

## Usage

```bash
node integrations/clawvault/parse-boards.js /path/to/your/notes
```

Pipe to a file for persistent state:

```bash
node integrations/clawvault/parse-boards.js ~/notes > state.json
```

Run it at the start of each AI session and inject `state.json` into your prompt.

---

## Example Output

```json
{
  "working_on": [
    "[Newsletter Launch — Board] Draft and publish Issue #1",
    "[Newsletter Launch — Board] Set up Beehiiv account with custom domain"
  ],
  "blocked": [
    "[Newsletter Launch — Board] Custom domain DNS propagation — waiting on registrar (est. 24h)"
  ],
  "decisions": [
    "[2026-03-01] Topic focus: productivity + AI tools (Newsletter Launch — Board)",
    "[2026-03-02] Platform: Beehiiv (Newsletter Launch — Board)",
    "[2026-03-05] No paid ads until 1,000 subscribers (Newsletter Launch — Board)"
  ],
  "next": "[Newsletter Launch — Board] Initial subscriber push — email personal network",
  "updated_at": "2026-03-14T17:00:00.000Z",
  "boards_parsed": 1,
  "boards": [
    {
      "board": "Newsletter Launch — Board",
      "path": "/path/to/notes/Newsletter Launch — Board.md"
    }
  ]
}
```

See [`example-output.json`](./example-output.json) for the full example.

---

## The Contract

Every run produces the same top-level shape:

| Field | Type | What it contains |
|---|---|---|
| `working_on` | `string[]` | Tasks currently in progress, prefixed with `[BoardName]` |
| `blocked` | `string[]` | Active blockers, prefixed with `[BoardName]` |
| `decisions` | `string[]` | Up to 5 most recent decisions, formatted as `[YYYY-MM-DD] decision (BoardName)` |
| `next` | `string \| null` | The single next task ready to start, or `null` if nothing is queued |
| `updated_at` | `string` | ISO 8601 timestamp of when the parse ran |
| `boards_parsed` | `number` | Count of active boards found |
| `boards` | `object[]` | List of `{ board, path }` for every board that contributed |

### What counts as "in progress"?

The parser looks for tasks in two formats:

- **Table rows** where a status column contains `In Progress` or `🔄`
- **Unchecked checkboxes** (`- [ ]`) under a `## In Progress` section heading

### What counts as "blocked"?

- **Table rows** in a `## Blockers` section
- **Unchecked checkboxes** under a `## Blocked` section heading

### What counts as a "decision"?

Table rows in `## Decisions` or `## Decision Log` sections where the first column is a `YYYY-MM-DD` date.

### What is "next"?

Checked in order:

1. An explicit `**Next:** Task name` marker anywhere in the doc
2. A table row with status `Ready` or `To Do`
3. The first unchecked item in a `## Backlog` section

---

## How to Integrate

### Option 1: State file on disk

Refresh on a schedule (cron, pre-session hook, etc.) and read at session start:

```bash
# Refresh state
node integrations/clawvault/parse-boards.js ~/notes > .clawvault-state.json

# In your AI session prompt, inject the file contents
cat .clawvault-state.json
```

### Option 2: Inline at session start

```bash
node integrations/clawvault/parse-boards.js ~/notes
```

Paste the output directly into your AI's context window at the start of each session.

### Option 3: System prompt injection

Read `state.json` in your wrapper script and inject it as a system prompt section:

```
## Current Project State
<contents of state.json>
```

---

## Board Format Compatibility

The parser handles both board formats found in PMS templates:

**Standard table format** (tasks.template.md style):
```markdown
## In Progress
- [ ] **Write Issue #1** — Newsletter Launch — Board — P1 — First subscriber email
```

**Decision Log format** (board.template.md style):
```markdown
## Decision Log
| Date       | Decision        | Rationale           |
|------------|-----------------|---------------------|
| 2026-03-02 | Platform: Beehiiv | Best free tier    |
```

Both Obsidian `[[wiki-links]]` and plain text references are handled — wiki-link brackets are stripped from output.

---

## Origin

ClawVault was extracted from the Jarvis AI assistant's `session-lifecycle.js` — the module responsible for loading project state into the heartbeat loop. The core parsing logic is identical; everything OpenClaw-specific (state files, governance utils, heartbeat wiring) has been removed to make this portable.
