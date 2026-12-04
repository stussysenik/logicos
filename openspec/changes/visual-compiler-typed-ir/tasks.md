# Tasks

## 1. Spec and contract

- [ ] 1.1 Finalize typed IR schema (node/port/edge/patch) and deterministic JSON serialization rules.
- [ ] 1.2 Define MVP type set and assignability rules (primitives, refs, list/object, generics).
- [ ] 1.3 Define graph<->code projection boundary (supported editable expressions; unmappable edits fail loudly).

## 2. Typed-port validation proof (next bottleneck)

- [ ] 2.1 Build a small HTML probe with 3 node types and typed ports.
- [ ] 2.2 Implement drag-connect validation: compatible connects, incompatible snaps back with reason.
- [ ] 2.3 Implement inference display for one generic node and a blocking export/run state on type errors.
- [ ] 2.4 Add in-page assertions: invalid edge count stays 0; valid edge created; error reason rendered.

## 3. Visual-source patching proof (existing)

- [x] 3.1 Prove stable-ID width drag emits 1-line source patch (`index.html`).
- [x] 3.2 Prove selection survives patch and missing-ID patch fails loudly (`index.html` tests).

## 4. Product wedge package

- [ ] 4.1 Capture Notion-agency MVP flow (Trigger/Logic/Action: Notion lead -> qualify -> create page + Slack).
- [ ] 4.2 Define pricing/packaging and pilot metrics (time-to-automation, edit diff size, type errors caught pre-run).
- [ ] 4.3 Record evidence in `JOURNAL.md` and commit spec/probe increments separately.
