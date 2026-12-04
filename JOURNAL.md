# Journal

## 2026-12-04 — logic os spec + probe

- **Ask:** write a proper markdown spec for a visual-compiler product idea; show before/after and frontend bottlenecks (Notion/v0 gap); include a small HTML exercise; use git often.
- **Did:** added `README.md` (LogicOS spec: graph=AST, typed IR, MVP, stack, 30-day path, risks); added `index.html` probe (stable `data-id`, drag width -> 1-line source patch, selection preserved, in-page tests).
- **Evidence:** `git log --oneline` shows 3 commits (`8a01c96`, `1e22ace`, `a7ce800`); probe asserts 1-line patch/ID preservation/missing-node failure in-browser.
- **Next:** add bi-directional source<->graph edit and typed-port validation probe.
