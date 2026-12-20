### Collect background results

1. Dispatch independent tasks up to the host's concurrency limit before waiting. Track each returned target, its scope and expected evidence. Continue your own independent work without duplicating a worker's assignment.
2. At a dependency, check for a `FINAL_ANSWER` from the required target. If missing, wait when supported. A wake-up may concern a different task. Recheck the target after a notification or timeout. Avoid polling. If the host only supports serial execution, disclose that limit.
3. Before relying on a report, compare it with the latest brief and the actual diff, output or source. Resolve discrepancies or report the gap. Apply the workflow's completion rule across all required results. Keep the session active until the required work is accounted for. Never assume workers survive session exit.

### Update an existing task

Use the target returned by `spawn_agent` (for example `/root/review`). Check the tools available on each side. The child may lack a tool that the parent has.

- **Running.** Use `send_message` with `target` and `message`. State what changed, which earlier instruction it replaces, the remaining scope and what evidence to return. A message cannot undo an action already in progress. If the task finishes before applying the update, check its report and state before proceeding.
- **Missing information.** The child pauses only the affected work. If it can message the parent, send the specific question to the parent and wait for the answer when supported. Otherwise return the missing input, work completed and any pending changes in the final report. Never guess the missing scope.
- **Completed.** Check the latest report or `list_agents` if available. `send_message` alone does not start a turn. Apply the handoff rule below even when the previous report requested missing information.
- **Verification.** Match the report to the target and latest instruction. Check the actual diff or tool evidence against both the allowed and excluded files. A successful send or a wait notification alone cannot confirm compliance. If messaging is unavailable, collect the current result and reconcile it before reassigning work. Avoid two writers on the same files.

### Hand off a new task

Follow [Fresh subagents by default](../../skills/poteto-mode/workflow.md#subagents). For a fix round, follow-up, retry or next queue item, call `spawn_agent` with a fresh task name. Include the original brief, every later directive, the prior agent's report and its branch. Identify which instructions supersede earlier ones.

Use `followup_task` on the previous target only when the work needs state held by that child **and** moving that state would be costly. Examples include its checkout, uncommitted changes or a process it still runs. If the report and branch suffice, start fresh. When resuming, state the applicable constraints and the next action explicitly.
