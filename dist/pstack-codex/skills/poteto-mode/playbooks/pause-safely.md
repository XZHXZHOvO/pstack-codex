### Pause safely

**Use this playbook only when the user explicitly asks to pause.** “Keep going”, going offline and context compaction do not trigger a pause.

1. Stop at a safe boundary. Start nothing new. Ask only this task's subagents to stop safely if supported. Verify their status and report anything still running or unconfirmed.
2. Preserve the worktree. Leave existing edits intact. Do not write a file, stage, commit, stash, push or open a PR without explicit user authorization for each action and target. A pause alone authorizes none of these.
3. Check progress without writing. Use available read-only evidence to confirm the project, branch, `HEAD`, uncommitted paths and the results of checks already run. Mark unknowns and failed checks clearly.
4. Leave a redacted handoff in chat. Follow [Session history](../../../docs/harness/codex.md#session-history). Summarize the goal, decisions, completed work, blockers, pending steps and the next action. Omit secrets, private details, transcripts and raw diffs.

**Reply:** give the handoff with the stopping point, what is on disk, what remains unverified and where to resume.
