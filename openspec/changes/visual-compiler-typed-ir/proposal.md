# Proposal

## Why

Notion agencies and ops teams can assemble data/UI but hit a complexity wall when workflows need real logic; they export to Zapier/Make and lose auditability. AI UI generators (v0/Lovable) produce fast UI but black-box logic and prompt-loop fixes. The missing primitive is a visual compiler: the graph is the AST, edits are patches, and wires are type-checked.

## What Changes

- Define a product + technical spec for **LogicOS**, a visual logic compiler for Notion-style automations (Trigger/Logic/Action; Notion + Slack).
- Make the typed IR the canonical source of truth; graph and code are projections that emit IR patches (bi-directional sync).
- Specify typed-port validation as the first moat proof (wrong connections cannot exist).
- Keep the existing `index.html` probe as proof for stable identity + minimal-diff source patching; extend the proof plan to typed ports.

## Capabilities

### New Capabilities
- `typed-ir`: Canonical typed graph AST/IR, node/port/edge schema, and patch semantics for graph/code projections.
- `typed-port-validation`: Design-time type checking and inference for node ports; invalid wires are rejected with reasons.
- `visual-source-patching`: Visual edits compile to minimal source patches with stable IDs and preserved selection/state.

### Modified Capabilities
<!-- None. New greenfield specs/probe. -->

## Impact

- New docs/specs under `openspec/changes/visual-compiler-typed-ir/`.
- Existing proof artifact: `index.html` (source patch + identity probe).
- Future implementation surface: Next.js/React Flow/Zustand UI, TypeScript+Zod schema, Elixir/Phoenix execution engine, Notion/Slack connectors.
- No production code or dependencies changed by this proposal.
