### Current chat

For an explicit scheduled follow-up on the current task, use `automation_update` with `kind: "heartbeat"` on the current thread. Follow [Scheduled tasks](23-automation.md#scheduled-tasks). Check the stop condition first. If already met, report the evidence and create no schedule. Never substitute a standalone job for a heartbeat.

Put the exact target, check, evidence to report, stop condition and any deadline in the replayed prompt. Preserve the requested interval. Each wake checks the latest state, reports meaningful changes and stops its own heartbeat when finished. If the user only asks to monitor a running job, keep checking in the active turn.
