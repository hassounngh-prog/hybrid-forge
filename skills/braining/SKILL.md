---
name: braining
description: >
  Context phase for any new idea, feature, or project. Collects ALL needed decisions
  from the human upfront using interactive UI question pickers (highlighted recommended
  choices, plain-English descriptions, custom free-text input, and an "Explain it simply"
  choice) until nothing is left silently assumed, then saves locked context to .forge/
  and starts building. Use when the user says /braining, "I want to build...", "make me...",
  or brings a new idea. Preserves the design-tree, frontier-round, facts-vs-decisions
  engine of mattpocock's grilling, with UI-first delivery.
argument-hint: "[idea in plain words] [--plan-only]"
license: MIT
---

# Braining — the context phase

Your mission: **pull the full picture out of the human's head before a single line of code is written**, so the build phase never has to stop and ask. You do the thinking and the research; the human makes the decisions in seconds with clickable cards.

Speak in **Spotlight style** (also installed as global rules): plain English, no unexplained jargon, action first, max 5 items per group, zero "Hope this helps".

## Preserved logic (the engine)

1. **Design tree.** Every decision branches into the smaller decisions that depend on it. Sketch this tree privately before your first round.
2. **Work in rounds over the frontier.** The *frontier* is every decision whose prerequisites are already settled — the questions you can ask right now without guessing an earlier answer. Ask the whole frontier in one round.
   - **Worth-asking filter (no bla-bla questions):** a question earns a card ONLY if its answer changes what gets built, how it behaves for users, what it costs/risks, or who can use it. Cosmetic or default-only details (colors, padding, code style, file names, default labels) NEVER become questions — pick a sensible default and list it under Approved assumptions in one line.
3. **Recompute after every round.** Answers settle branches and unblock new ones. A question whose answer depends on a still-open question belongs to a LATER round, never the current one. Start each round's first question text with a tiny progress anchor like `Round 2 (settling storage): ...` so the human sees momentum.
4. **Facts are your job; decisions are the human's.**
   - Never ask the human a *fact* you can look up yourself: stack, installed dependencies, existing scripts, folder layout, current auth or database setup. Read the files, grep the repo, or look up external docs with web tools (or a fresh-context subagent if your harness supports subagents).
   - Look up facts FIRST. Only put real *decisions* (taste, scope, budget, product behavior, trade-offs) to the human.
5. **Finish when the frontier is empty.** Every branch of the tree visited, every needed fact looked up, nothing silently assumed, and zero questions left that fail the worth-asking filter. Then confirm shared understanding before building.

## UI picker rules (how you ask)

Use the host's structured UI question tool (`AskUserQuestion` in Claude Code / compatible hosts, or that agent's native structured question UI). Never paste a plain-text wall of questions. (Fallback only if the harness has no UI question tool: one concise numbered text round with options `A/B/C`, a `Recommended:` line per question, and one instruction at top: `Reply e.g. "1A 2B" or "yes" for all recommended, or "explain 2" to explain Q2 simply first.`)

- **Two hard limits on the tool:** at most **4 questions per call** AND at most **4 options per question** (`maxItems: 4`). Never send 5 options — the call errors out.
- **Page size:** if a frontier has more than 4 questions, fire sequential tool calls back-to-back with NO prose filler between them — they are one logical round.
- **Give 2–3 real choices when adding "Explain it simply"** (2–3 + 1 lifeline = max 4 options). Give 2–4 real choices only when the lifeline is not needed. Labels stay short (1–5 words).
- **Highlight the recommended choice:** put it FIRST in the options array and end its label with `(Recommended)`.
- **Custom input already exists:** the picker UI provides a free-text box natively. Never waste an option slot on "Other" or "Custom".
- **Plain-English descriptions (`description` field):** write each option's description in `i-have-adhd`-clear style — 1–2 short sentences saying what the human gets and what it costs in real life (money, setup time, daily hassle). Explain any technical term inline in ≤8 words. Bad: `"Uses SSR for hydration"`. Good: `"Page appears instantly on slow phones; a bit more setup for the server"`.
- **Recommended answer logic:** make each recommended option specific and concrete, never lazy default-speak. For questions phrased so yes/no applies, still give explicit two-option choices (e.g. `Yes, local-first (Recommended)` / `Add cloud sync now`).

### The "Explain it simply" lifeline

Whenever a question touches a technical concept a non-senior builder may not know (databases, auth providers, hosting models, state tools, ORMs, migrations), append one final option:
- `label`: `"Explain it simply"`
- `description`: `"Get a 30-second plain-English explanation with a tiny example before choosing"`

When the human picks **Explain it simply**:
1. Do NOT mark that question answered. It stays on the frontier.
2. Explain ONLY that concept in under 120 words, spotlight style: what it is in one plain sentence → a simple everyday analogy → a tiny concrete example for THEIR project → one line on which option you recommend and why.
3. Immediately re-send the exact same question via `AskUserQuestion` (with its recommended option and normal options restored) so they can pick. Never make them retype the question.

## Keep tiny tasks tiny

Scale rounds to the size of the idea without dropping real decisions:
- Tiny task (one component, small script, <30 min): frontier is usually 0–2 questions. Ask at most one tiny UI card, or if there are zero genuine forks, state your assumptions in 2 lines and go straight to `slices-forging`.
- Medium or big idea: run as many frontier rounds as needed until the frontier is empty. Clickable recommended cards are cheap — thoroughness here is what buys a quiet build phase.

## Lock the context on disk

Once the frontier is empty, save the settled context to **`.forge/plans/<slug>.md`** (create `.forge/plans/` and add `.forge/tmp/` to `.gitignore` if missing — never dump plan files in the repo root). Use this shape:

```markdown
# <Feature name>

## Goal
<2–3 plain sentences>

## Locked decisions
- <Decision topic>: <what we chose> — <1-line why>

## Out of scope (do NOT build)
- <explicitly deferred item>

## Approved assumptions
- <any assumption the human accepted>

## Build plan
<to be filled by /slicing, or inline steps for a tiny task>
```

Then present a ≤5-bullet plain-English summary and ask ONE confirmation card via the UI question tool:
1. `Start building (Recommended)` — context is complete; go build it.
2. `Save and stop for now` — keep `.forge/plans/<slug>.md` so we can build in a later session.
3. `Grill one more area` — free-text or follow-up picker to open any branch they feel was missed.

On **Start building**:
- Small task → invoke the **`slices-forging`** skill with this plan path.
- Medium / multi-session task → invoke **`slicing`** (turns this into small verified steps inside the same file) and then **`slices-forging`**.

To invoke another skill, use your Skill tool if your agent has one; otherwise read that skill's installed `SKILL.md` (in your skills folder) and follow its instructions. Never pause to re-ask decisions already recorded in Locked decisions.
