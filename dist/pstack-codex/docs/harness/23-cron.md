### Standalone project runs

Use `automation_update` with `kind: "cron"` only when the user explicitly requests independent runs of a project task. Each run opens a new chat. Follow [Scheduled tasks](23-automation.md#scheduled-tasks). For follow-ups that need the current chat, keep them in that chat. If the intended destination is unclear, resolve it before scheduling.

Use `list_projects` to match the absolute project root to one `projectId`. Check `--ready` there before scheduling. Use the local `executionEnvironment` supported by the host. If the required isolation or project is unavailable, stop and explain. Never silently target another checkout. Use supported model and effort values when required by the tool. Local tasks need the app running and the computer awake.

Write a self-contained prompt in the user's language. Name the project, public entry (use `$pstack:poteto-mode` followed by the workflow name for internal skills), inputs, allowed actions, verification, report destination and stop condition. Keep the cadence in the scheduler. For each run, resolve the project again, check setup through the skill entry and do one pass. Do not assume access to a previous run or repeat a completed side effect. A successful daily check finishes that run only. Pause the series when its overall stop condition is met.
