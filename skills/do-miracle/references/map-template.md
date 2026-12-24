# Map and ticket file templates (local `.forge/` tracker)

## Map file: `.forge/miracle/<slug>/map.md` — an INDEX, not a store
Load the map at the start of every `do-miracle` session (it stays small). Open tickets are **never** listed on the map — find them by scanning `Status: open` in `tickets/*.md`. A decision's detail lives **only once**, in its ticket file; the map keeps a 1-line gist + link.

```markdown
# Do-Miracle Map: <effort name>

## Destination
<what reaching the end looks like: a clear spec, a locked architecture decision set, or a defined migration path — 1–2 lines. Every session reads this first.>

## Notes
<domain; standing user preferences; skills to use; "build inside map" ONLY if user explicitly opted into executing in map>

## Decisions so far
<!-- index only: one line per closed decision ticket — gist + link to detail -->
<!-- example: - [Payments Provider Choice](tickets/03-payments-provider.md): Stripe — fastest KYC + strongest TS SDK -->

## Not yet specified
<!-- FOG: in-scope questions we can't state precisely YET. Each bullet: the fuzzy area/question. Graduates into tickets when earlier answers make it sharp, then REMOVE it from here. -->

## Out of scope
<!-- Beyond the destination — ruled out of THIS effort. Never graduates unless Destination is redrawn. Link closed ticket if mis-scoped ticket was closed. -->
```

## Ticket file: `.forge/miracle/<slug>/tickets/NN-<slug>.md` (NN = 01, 02...)
Create file first with all fields, then wire `Blocked by:` numbers in a second pass so numbers always reference real files. One file per ticket — never one giant combined tickets file.

```markdown
# <Clear human-readable title — refer by this title in chat, never bare "ticket 03">
Type: research | prototype | grilling | task
Status: open | claimed | closed
Claimed by: <agent/session name or blank>
Blocked by: none | 01, 03

## Question
<One sharp decision or investigation question — sized to fit inside ONE fresh agent session.>

## Resolution
<Filled ONLY on close: the answer / facts (URLs, env var NAMES — never secret values), plus links to research note file or prototype folder.>
```

## Optional GitHub Issues mirror (only if user asks to sync)
Default stays 100% local `.forge/` files — never require an issue tracker account. If user asks to mirror on GitHub: create open issues with `gh issue create` (title = ticket title, body = question + `Type/Status/Blocked by` header) and record real GitHub issue numbers in a `GitHub: #<n>` line on each local ticket; use native `Blocked by` links where available (`gh` sub-issues/dependencies) or the body line fallback. Mirror closes with a closing comment holding the answer and link to local detail. Never mirror if `gh` isn't installed/authed without first telling the human.
