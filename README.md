# LogicOS

Visual compiler for business logic: the graph is the AST, not a drawing.

> General problem: any workflow/state logic that must be correct (ops, fintech, internal tools, AI agents). Notion is the first wedge, not the boundary.

**Shape:** prompt + typed graph + IR/trace. Graph edits become typed IR patches; invalid ports cannot connect; validated flows compile/execute/export.

## Run (dummy, no API keys)

```bash
pnpm install
pnpm dev
# or: pnpm start
# http://localhost:8000/landing.html
# http://localhost:8000/app.html
# http://localhost:8000/probe.html
```

Test/typecheck:
```bash
pnpm test
pnpm typecheck
```

Stack: Bun + Hono + TypeScript + pnpm (no external APIs; connectors run in dummy mode).

## Before / After

| Before | After |
| --- | --- |
| Prompt -> generated code blob -> hope it works | Prompt -> typed logic graph (AST) -> verified UI + executable flow |
| Visual editors regenerate source; diffs are noisy, IDs drift | Edits patch IR/nodes; source and graph stay in sync |
| Logic hidden in Zapier/Sheets/microservices | Logic visible, typed, testable, auditable |
| Bugs found at runtime | Bad connections rejected at design time (type-checked wires) |

## Problem (before -> after)

| Bottleneck | Before | After (compiler contract) |
| --- | --- | --- |
| Identity drift | Clicking a UI box can't reliably map to code; IDs lost on regen | Stable `data-id`/node IDs map UI <-> IR <-> source |
| Noisy rewrites | Drag one thing, tool reprints whole file/component | Visual edit emits AST/IR patch; one semantic change = minimal diff |
| State/selection loss | Re-render/regen resets focus, selection, scroll | Patch preserves node identity; selection survives |
| Hidden logic | Workflow behavior buried in glue code/Zapier | Typed graph makes data flow explicit and testable |
| Late failures | Bad wiring fails at runtime | Port types reject invalid connections at design time |
| Black-box AI | Prompt loop to fix generated code | AI emits graph schema; user edits graph/code bidirectionally |

**Notion needs:** logic blocks (data -> compute -> data) without leaving the page.  
**v0/Lovable needs:** generated UI plus inspectable, editable logic graph (not prompt-only fixes).

## Product

**LogicOS**: a 3-pane visual logic IDE.

1. **Command bar** - describe the workflow in plain language.
2. **Live canvas** - generated UI preview, wired to real state.
3. **Logic graph** - typed node graph (AST/IR) the user can sculpt.

Output: deploy as internal tool, or export code (React UI + Elixir execution).

## PLT Core

- **Graph = AST.** Nodes/edges are the program, not a diagram of it.
- **Strong static types.** Ports carry types (`Money`, `Date`, `UserId`); incompatible wires cannot connect. Hindley-Milner-style inference reduces labels.
- **Denotational semantics.** Each node has a defined meaning; same graph compiles to targets (TS/Elixir/WASM) without semantic drift.
- **IR pipeline.** `Prompt/Graph -> Visual IR -> Typed IR -> Optimized IR -> Target code/runtime`.
- **Optimizations/proofs.** Algebraic simplification (merge redundant filters), reachability/dead-path highlighting, deterministic execution traces.

```mermaid
flowchart LR
    P[Prompt / Edit] --> G[Visual Graph AST]
    G --> T[Type Check]
    T --> IR[Typed IR]
    IR --> O[Optimized IR]
    O --> UI[React UI]
    O --> EX[Elixir Runtime]
    O --> CODE[Exported Code]
```

## MVP (chargeable)

Target: Notion agencies / ops teams building internal automations.

Nodes (minimum):
- **Trigger:** property changed, schedule.
- **Logic:** filter/branch, formatter.
- **Action:** update/create Notion page, Slack/email.

Proof moment: "When lead -> Qualified, create project page, assign owner, Slack notify; add a 20% margin guard by dragging one node."

Pricing: Free (2 flows/100 runs) · Pro $19 (20/2k) · Agency $99+ (unlimited, white-label, priority).

## Strategy

- **Vertical wedge:** start with high-stakes workflow correctness (FinTech/ops approvals), not a generic no-code canvas.
- **Sell the audit:** “prove this workflow is correct/auditable,” not “build faster.”
- **Bridge, don’t trap:** graph <-> code bi-directional; exportable code.
- **Scale path:** internal tools -> logic modules marketplace -> AI-agent control plane.

## Stack

| Layer | Choice | Role |
| --- | --- | --- |
| UI | Next.js + Tailwind | IDE shell, generated UI |
| Graph | React Flow + Zustand | graph view/state, selection, undo |
| Types | TypeScript + Zod | schema/port validation |
| AI | Claude 3.5 Sonnet API | prompt -> JSON graph schema (not raw code) |
| Compiler/exec | Elixir/Phoenix + Postgres | validate/execute graphs, isolated workers |
| Infra | Docker/Fly.io | deploy BEAM workers |

## Run the product

```bash
node server.mjs
# http://localhost:8000/landing.html  (landing)
# http://localhost:8000/app.html      (compiler IDE)
# http://localhost:8000/probe.html    (source-patch probe)
```

Tests:
```bash
node --test tests.mjs
```

## What is built

- `landing.html` — product page (general workflow compiler; Notion first wedge).
- `app.html` — 3-pane LogicOS IDE: intent, typed graph, IR/validation/trace.
- `server.mjs` + `lib/compiler.mjs` — canonical typed IR, type-check, compile, execute, code export, flow API (`data/flows.json`).
- `probe.html` — source-patch proof: stable `data-id`, drag width => 1-line source patch, selection survives.
- `openspec/changes/visual-compiler-typed-ir/` — product+technical spec (A/C/B/B).

## 30-Day Path

- **W1:** Notion OAuth, JSON-flow executor, run logs (Elixir).
- **W2:** React Flow canvas, Trigger/Logic/Action nodes, save graph JSON.
- **W3:** execute saved graphs, test-per-node, failure traces.
- **W4:** Notion-aesthetic polish, Stripe tiers, 10 consultant pilots.

## Risks / Gates

- No silent code regen: every visual edit is an IR patch with a diff.
- No untyped wires: schema mismatch blocks connection.
- No black box: graph <-> code toggle, inspectable execution trace.
- No prompt-loop trap: manual graph edits are first-class, deterministic.
