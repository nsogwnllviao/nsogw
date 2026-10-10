---
description: Pick up the next open launch-gate issue in number order, implement it through the orchestrated workflow, and deploy to staging when green.
agent: novis-orchestrator
---

Run the autonomous next-issue loop for: $ARGUMENTS (empty = next in order; an item/issue number is accepted only if it IS the next open one).

1. Load skills `novis-env` (always) and `novis-staging` (only on server). Record `NOVIS_WHERE` / `NOVIS_ENV` first — on local, deploys become printed handoffs, never executions.
2. Find the candidate: `glab issue list -l launch-gate -F ids` lists the OPEN launch-gate issues (item 9 / #2 is closed, so it is absent); take the lowest id in the #2–#10 range (next one after #2 is #3 = item 10). That single issue is the only candidate. `glab issue list --all` is inventory only, never candidate selection. Enforce number order + the AGENTS.md out-of-scope list — refuse anything else unless the issue marks it parallel-safe.
3. Run the `/novis-task` workflow for that issue: explorer scout → contract-first backend/frontend dispatch → `@novis-reviewer` → `@novis-ops`.
4. Red gate: reviewer `REQUEST_CHANGES` or any ops step FAIL → stop, report findings, no deploy.
5. Green gate (`APPROVE` + all ops PASS): on server/staging delegate the deploy to `@novis-deploy` (backup → up → migrate → seed → public-URL health). On local, print the exact server handoff commands instead.
6. Post evidence to the issue (`glab issue note <n> -m "..."`: files changed, test output, staging proof URLs); only the human closes the issue, and production deploys always need explicit human `CONFIRM_PROD=yes`.
