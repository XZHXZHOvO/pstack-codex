## Task progress

Before starting a Playbook or launching workers, copy every step in order into the task list. Keep separate phases for `arena`, `swarm` and `figure-it-out`. Insert designed work between C and D for `figure-it-out`. Expand nested workflows without losing the parent list.

Run `node "<package>/scripts/playbook-steps.mjs" <slug>` for initial text or add `--json` for a plan. Use the filename without its extension. Check the abbreviated labels against the full workflow and adapt them to Codex and the user's scope. If the helper is unavailable, copy the steps directly. Keep all four Feature checkpoint items, even when marked `n/a` with reasons.

Setup normally enables `tools.update_plan.enabled` in the project's `.codex/config.toml`. Check the actual tools and mode in this session. In Plan mode discuss the proposal in text and do not call `update_plan` or start implementation. Choosing a proposal and reporting execution progress are separate actions.

During execution map `todolist` to `update_plan` or an equivalent tool only when available. Follow its schema. Otherwise, or after rejection, keep the same numbered checklist in chat. Preserve progress across switches and handoffs. Never create a goal or external ticket to track steps.

Start items as `pending`, mark the current one `in_progress` and update at each transition. Mark `completed` only after checking the result. Keep failed or blocked items open with reasons, distinguish skipped work from success, and reopen invalidated results. Reconcile evidence, pending decisions and remaining steps before reporting.
