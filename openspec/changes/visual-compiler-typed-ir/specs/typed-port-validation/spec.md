# Spec Delta

## Purpose
Make invalid workflow wiring impossible at design time by type-checking node ports before execution or code export.

## ADDED Requirements

### Requirement: Typed ports
The system SHALL assign every node input/output port a type (`string`, `number`, `boolean`, `date`, `object<T>`, `list<T>`, `union`, `ref<NotionRecord>`, etc.). Types MUST be visible to the user and machine-checkable.

#### Scenario: Port type is explicit
- **WHEN** a user inspects a node port
- **THEN** the UI shows the port's declared or inferred type

### Requirement: Connection type checking
The system SHALL reject a connection when output and input types are incompatible. The rejection MUST include a human-readable reason and no edge SHALL be created.

#### Scenario: Incompatible wire blocked
- **WHEN** a user drags a `boolean` output to a `number` input
- **THEN** the connection is refused
- **AND** the UI explains the mismatch (`boolean` is not assignable to `number`)

### Requirement: Type inference
The system SHALL infer unspecified port types from connected known types using Hindley-Milner-style constraints where possible; unresolved or conflicting constraints MUST be surfaced as errors.

#### Scenario: Inferred generic formatter
- **WHEN** a generic formatter node receives a `date` value
- **THEN** its output type resolves to the formatter's declared return type
- **AND** downstream ports accept/reject based on that resolved type

### Requirement: Compile-time safety gate
The system SHALL prevent execution/export of graphs with type errors, unreachable required inputs, or ambiguous inference.

#### Scenario: Export blocked
- **WHEN** a graph contains an invalid or unresolved connection
- **THEN** export/run actions are disabled with the blocking error location
