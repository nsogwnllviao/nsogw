---
description: Dispatch a launch-gate issue through the orchestrator (decompose, delegate in parallel, gate review).
agent: novis-orchestrator
---

Run the Novis orchestrated workflow for: $ARGUMENTS

1. Identify the item/issue number in $ARGUMENTS (item N = issue N+4, epic #4). Enforce number order and the out-of-scope list — refuse parallel/next-item starts unless the issue marks them parallel-safe.
2. Scout with @novis-explorer, then decompose into backend/frontend subtasks with an explicit contract seam.
3. Dispatch owners in parallel via the Task tool, then gate with @novis-reviewer and @novis-ops.
4. Report: files changed, contract decisions, test/verify evidence, remaining staging/prod proofs.
