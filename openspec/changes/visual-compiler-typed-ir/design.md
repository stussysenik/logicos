# Design

## Context

LogicOS targets Notion agencies/ops teams (wedge A): build Trigger/Logic/Action workflows that connect Notion + Slack with auditable logic. Current state is a local probe (`index.html`) proving stable-ID visual->source patching with minimal diffs. No backend/runtime exists yet; this change defines the compiler contract before platform build-out.

## Goals / Non-Goals

**Goals:**
- Make graph IR the canonical AST (Q2=C): graph/code are projections; edits become IR patches.
- Prove typed-port validation first (Q4=B): invalid wires cannot connect.
- Preserve identity/minimal diffs: stable IDs, selection/focus preserved, no full regen.
- Keep scope product+technical spec plus probe proof (Q3=B).

**Non-Goals:**
- Full Next.js/Elixir scaffold or production connectors.
- General-purpose programming language.
- Solving all bi-directional code editing; only supported workflow expressions map to IR initially.

## Decisions

- **Canonical IR (chosen):** normalized typed graph (`nodes`, `ports`, `edges`, `bindings`, `meta`). Rationale: one truth enables patching, undo, review, export. Alt rejected: code-canonical (loses visual semantics), graph-only (black box).
- **Patch protocol:** JSON patch-like ops over IR (`addNode/updateNode/addEdge/removeEdge/setBinding`) with node/edge IDs; source edits are span patches from IR diff. Alt rejected: regenerate file/AST print (noisy diffs).
- **Type system:** small closed set for MVP (`string|number|boolean|date|json|list<T>|object{...}|NotionRecordRef|SlackChannelRef`) + generics for formatter/filter nodes. Hindley-Milner-style constraint solve for unknowns; conflicts block compile/export. Alt rejected: runtime-only checks (too late), full dependent types (over-scope).
- **Validation UX:** ports show types; drag previews compatibility; bad drop snaps back with reason; compile/export disabled on type errors. 
- **Execution model (future):** Elixir/Phoenix executes validated IR in isolated workers; JS side only validates/authoring. Alt rejected: execute untrusted generated JS in-browser as source of truth.
- **Probe strategy:** keep `index.html` for patching proof; add typed-port probe (nodes/wires) as next artifact proving blocked invalid edges and inferred type display.

## Risks / Trade-offs

- **Bi-di sync complexity** -> constrain editable code surface to generated/structured regions; fall back to graph-only edit when unmappable.
- **Type inference confusion** -> show inferred type + provenance ("from Notion.Title"); surface conflicts, never guess.
- **ID instability breaks trust** -> IDs are UUID/slug stable; patches fail loudly on missing IDs.
- **Over-scoping to platform** -> MVP limited to 3 node kinds and 2 connectors.
