# Session Lifecycle Pattern

How AI assistants should start and end work sessions using PMS documents.

---

## The Problem

AI assistants have no persistent memory between sessions. Without a handoff protocol, each session starts cold — the AI has to rediscover what was happening, what decisions were made, and what to do next.

PMS solves this with a simple contract: the AI reads before acting, and writes before stopping.

---

## Session Start Protocol

At the beginning of any work session, your AI assistant should:

1. **Read the Project document** — understand the goal, done criteria, scope, and constraints
2. **Read the Board** (if it exists) — identify the current milestone and what's in progress
3. **Read the Tasks** (if it exists) — find what's blocked vs. ready to work on
4. **Identify the next action** — the first unblocked task that moves the project forward

Prompt your AI to do this explicitly:

```
Before we start: read the Project document at [path] and tell me:
1. What the goal is
2. What's currently in progress
3. What we should work on next
```

---

## Session End Protocol

Before ending a session, your AI assistant should update the PMS documents to capture what happened:

1. **Update the Project** — check off completed steps, add any new decisions
2. **Update the Board** — check off completed milestone tasks, add to Recent Work log
3. **Update Tasks** — move items between lanes (In Progress → Done, Backlog → In Progress)

Prompt your AI to do this explicitly:

```
Before we stop: update the PMS documents to reflect what we accomplished.
Check off completed items, log any decisions made, and note what's next.
```

---

## The Core Contract

| When | What the AI does |
|------|-----------------|
| Session start | Reads PMS docs → reports current state → picks next task |
| During work | Updates docs as decisions are made |
| Session end | Checks off completed items, logs decisions, notes next action |

---

## Why This Works

Markdown files are the memory. The AI reads them like a human reads their notes — quickly getting up to speed on context that would otherwise be lost.

The session lifecycle isn't about ceremony. It's about making sure the AI always knows:
- **Where we are** (Board milestones)
- **What we're doing** (Project steps)
- **What we decided** (Decision log)
- **What's next** (Tasks backlog)

---

## Tips

**Keep documents updated in real-time.** The more current they are, the more useful they are at session start.

**Use the Decision log.** Every time a significant choice is made, add it to the decisions table. Future sessions (and future you) will thank you.

**Don't over-document.** The goal is enough context to pick up where you left off, not a complete audit trail. Keep entries terse.

**Start with Project only.** You don't need Board or Tasks for small work. Add them when complexity warrants it.
