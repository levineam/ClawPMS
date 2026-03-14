# PMS — AI-Native Project Management System

**Pure markdown templates. Works with any AI assistant. No dependencies.**

---

## What is PMS?

PMS is a lightweight project management system built for AI assistants. It's a set of markdown templates that give your AI — Claude, ChatGPT, Gemini, Cursor, or any other — a structured way to plan, track, and verify complex work across sessions.

No runtime. No database. No config files. Just markdown you can open in any editor.

---

## Why?

AI assistants are powerful but forgetful. Without structure, they:
- Lose track of what they were working on
- Skip verification steps
- Make decisions that contradict earlier ones
- Drift from the original goal

PMS gives your AI a shared source of truth it can read, update, and reason about — across sessions, across tools, across runtimes.

---

## The 4 Document Types

| Document | Required? | Purpose |
|----------|-----------|---------|
| **Project** | ✅ Required | The single source of truth: what, why, how, and execution steps |
| **Board** | Optional | Status dashboard with milestones for bigger work |
| **Tasks** | Optional | Granular task lanes for team or multi-stream work |
| **OKR** | Optional | Objectives and key results for strategic alignment |

---

## When to Use What

**Small work** (1–3 steps, one session):
→ `Project` only

**Medium work** (multiple milestones, days/weeks):
→ `Project` + `Board`

**Big work** (multiple people, streams, or quarters):
→ `Project` + `Board` + `Tasks` + `OKR`

Start minimal. Add documents as complexity grows.

---

## Quickstart

### 1. Copy the templates

```bash
git clone https://github.com/levineam/pms.git
cp pms/templates/* your-project/
```

### 2. Tell your AI about them

Paste this into your AI assistant to get started:

```
I'm using PMS (AI-native Project Management System) to manage my work.
Templates are in templates/. When starting a new project, create a Project
document using the template at templates/project.template.md. Fill in the
Goal, Done Criteria, Scope, and Steps sections before beginning work.
Update the document as you make progress.
```

### 3. Start a Project

Tell your AI:

```
Create a new Project for [what you want to build] using the PMS template
at templates/project.template.md
```

Your AI will fill in the template, then use it to guide execution and verify completion.

---

## Templates

### [`templates/project.template.md`](templates/project.template.md) — Project *(required)*
The core document. Combines the brief (what + why) and the plan (how) into one file. Before any work begins, the AI fills in the goal, done criteria, scope, constraints, and execution steps. After work completes, the AI verifies against the done criteria.

### [`templates/board.template.md`](templates/board.template.md) — Board *(optional)*
A milestone-based status dashboard. Use for work that spans multiple sessions or phases. The AI updates milestone checkboxes and logs decisions as work progresses.

### [`templates/tasks.template.md`](templates/tasks.template.md) — Tasks *(optional)*
Granular task lanes: In Progress, Blocked, Backlog, Done. Each task links back to a Board. Use when work involves multiple parallel streams or team members.

### [`templates/okr.template.md`](templates/okr.template.md) — OKR *(optional)*
Objectives and Key Results for strategic alignment. Links Projects to measurable outcomes. Includes an orphan check to surface work that isn't tied to a goal.

---

## Example

See [`examples/example-project.md`](examples/example-project.md) for a fully filled-out Project document. It shows what each section should look like with real content.

---

## Session Lifecycle

See [`docs/session-lifecycle.md`](docs/session-lifecycle.md) for the recommended pattern for how AI assistants should start and end work sessions using PMS documents.

---

## Principles

**Generic over specific** — Templates work for any kind of project, not just software.

**Portable over proprietary** — Plain markdown files you can open anywhere, with any tool.

**Principle-based over hardcoded** — Templates provide structure and intent, not rigid rules. Adapt them.

**Works with any AI** — Claude, ChatGPT, Gemini, Cursor, Copilot, open-source models — if it can read markdown, it can use PMS.

---

## Integrations

### [ClawVault](integrations/clawvault/README.md) — Parse boards into structured JSON

ClawVault is a standalone Node.js script that reads your active PMS board files and outputs a structured JSON snapshot of current project state:

- `working_on` — tasks in progress across all boards
- `blocked` — active blockers
- `decisions` — the 5 most recent decisions with dates
- `next` — the next task ready to start

Zero dependencies. Works with any notes directory.

```bash
node integrations/clawvault/parse-boards.js /path/to/your/notes
```

Pipe the output into your AI assistant's context at session start so it knows exactly where every project stands — without reading every board file from scratch.

→ [Full docs and integration guide](integrations/clawvault/README.md)

---

## License

MIT — see [LICENSE](LICENSE).
