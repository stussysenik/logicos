# Spec Delta

## Purpose
Guarantee visual edits preserve code identity by compiling interactions into minimal source patches instead of regenerating files.

## ADDED Requirements

### Requirement: Stable source identity
The system SHALL assign stable IDs to editable source/IR nodes and preserve them across edits, renders, and saves.

#### Scenario: Selection survives edit
- **WHEN** a user selects a node and edits one property
- **THEN** the same node remains selected
- **AND** its ID is unchanged in IR and source mapping

### Requirement: Minimal diff patching
The system SHALL update only the source span(s) affected by a visual edit. Unrelated formatting, ordering, and lines MUST remain unchanged.

#### Scenario: One property change
- **WHEN** a user drags a block width from 420px to 333px
- **THEN** the source diff contains only that width value/line
- **AND** no unrelated nodes are rewritten

### Requirement: Traceable mapping
The system SHALL maintain a bidirectional map from rendered element -> IR node -> source span.

#### Scenario: Click maps to source
- **WHEN** a user clicks a rendered block
- **THEN** the system highlights the owning IR node and source range

### Requirement: Failure is explicit
The system SHALL fail loudly when an edit target cannot be mapped; it MUST NOT guess by regenerating the whole file.

#### Scenario: Missing node mapping
- **WHEN** a patch targets an unknown node ID
- **THEN** the system returns an error identifying the missing ID
- **AND** source remains unchanged
