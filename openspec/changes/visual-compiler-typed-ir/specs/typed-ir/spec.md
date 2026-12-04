# Spec Delta

## Purpose
Define the canonical typed graph IR so visual graph and generated code are projections of one program AST, not separate sources.

## ADDED Requirements

### Requirement: Canonical graph IR
The system SHALL represent a workflow as a typed directed graph IR with stable node, port, and edge IDs. The IR SHALL be the canonical source of truth; visual graph and code projections MUST be derivable from it.

#### Scenario: Graph is the AST
- **WHEN** a user creates or edits a Trigger/Logic/Action workflow
- **THEN** the system stores the workflow as IR nodes/ports/edges with stable IDs
- **AND** no behavior exists only in rendered UI or only in generated code

### Requirement: Patch-based edits
The system SHALL apply edits as explicit IR patches (add/update/remove node, port, edge, binding) rather than full-program regeneration.

#### Scenario: Minimal semantic patch
- **WHEN** a user changes one node property or connection
- **THEN** the system emits one IR patch describing that semantic change
- **AND** unrelated nodes, IDs, and ordering remain unchanged

### Requirement: Bi-directional projection
The system SHALL support graph->IR and code->IR projections. When either projection changes, the system MUST reconcile by patching IR and re-projecting affected views.

#### Scenario: Code edit updates graph
- **WHEN** a user edits a supported workflow expression in code view
- **THEN** the compiler parses the edit into an IR patch
- **AND** the graph updates to reflect the same node/edge/state

### Requirement: Deterministic serialization
The system SHALL serialize IR deterministically (stable key ordering and stable IDs) so equivalent programs produce identical IR text.

#### Scenario: Round trip
- **WHEN** a workflow is serialized, parsed, and serialized again
- **THEN** the resulting IR is byte-identical
