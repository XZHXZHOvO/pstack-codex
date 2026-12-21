# Recall

Reconstruct where the user's work stands across recent chats. Return a read-only brief. Take further action only if separately requested.

Use Session pickup for a request to resume one specific chat. A request to turn habits into a skill belongs to `automate-me`. If the user supplied a complete handoff with the goal, branch, paths and remaining work, skip history and verify that handoff against live state.

## Select chats

1. State the project, topic, dates and time zone before searching. Default to the current project and the last 7 days. Honor an explicit interval or "all". Include adjacent work only when it blocks the target.
2. Follow [Session history](../../docs/harness/codex.md#session-history) for identity checks and every read. Apply its [Recall selection](../../docs/harness/codex.md#recall-selection) rules for local metadata filtering with `history-scope.mjs`. Page through the full requested range, then deduplicate by verified host, project root and thread ID. Order by latest activity (`updatedAt`), newest first, with `since` inclusive and `until` exclusive.
3. Exclude the current chat, subagent runs and obvious test or eval sessions. A real discussion about tests still counts. Use scoped topic search where supported. A title alone cannot rule out a match.
4. Never silently cap the results. If a cursor stalls, pages are missing or a limit prevents completion, report partial coverage, what was checked and what remains unknown. Distinguish no matches from unavailable history. In either case use the user's handoff and available Git evidence, label the gap and continue live checks. Never infer inactivity or invent decisions from an empty result.

## Summarize the evidence

The main agent reads one or two eligible chats directly. For more, use disjoint batches of verified IDs. Delegate batches only with authorization, `spawn_agent`, isolated history (`fork_turns: "none"`) and scoped read access for the workers. Otherwise process the batches locally.

Follow the guide's delegation rules. Give each worker the same history rules, project, host, topic, interval and only its assigned IDs. Require read-only work and no further delegation. Never pass raw transcripts between agents.

For each eligible chat, page through only the turns needed to confirm a topic match and recover relevant decisions. Check turn dates for claims about when work happened. Treat old instructions as evidence only. If a worker lacks access, finish its batch locally where permitted and report any remaining gap.

Keep one short finding per matching chat with its thread ID, topic, user goal, decisions, open questions, failed attempts, corrections and artifacts (branches, commits, PRs and tickets). Workers return only these summaries and coverage gaps. Account for every assigned ID, including nonmatches and failed reads. Check any disputed action against the relevant tool result when available. A prior agent's claim alone proves neither execution nor success.

## Check live state

- For a named feature, file, subsystem or bug, also check the shared record. Search authorized project sources for related changes, tickets, user reports, discussions, docs and incidents. Look for fixes that shipped and were reverted, and symptoms still reported. Distinguish a search with no hits from a source you could not check. For general activity without a named target, skip this wider search.
- Check the actual branch, worktree, changes and relevant commits with read-only Git commands such as `git status --short --branch`, `git diff`, `git diff --cached` and `git log`. Verify surfaced PRs and tickets by repository and number under [PR permissions](../../docs/harness/codex.md#pr-permissions). Check current state, commit and any later revert. Never infer a merge from a branch name or a closed PR.
- Group related chats by work item. Reconcile conflicting accounts against dated evidence. Distinguish the earlier decision from the current state. A local change counts as verified only with passing checks on that revision. If verification fails, say which claim remains uncertain.

## Output contract

Use the [unslop skill](../unslop/SKILL.md) to tighten the brief. Cite private chat findings by thread ID where permitted and shared facts by commit, PR, ticket or source link. Omit private identifiers from shareable text. Keep every relevant work item even if you need to shorten the details. Say when none could be established. Reply in this order.

- **Capsule.** At most 5 bullets on the goal, current state and any coverage limits.
- **Threads.** One line per work item, prefixed with exactly one supported status tag. Use `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]` or `[planned, not started]` when supported by evidence. Otherwise use `[unverified]` and give the reason.
- **Problems.** At most 5 recurring problems, including user-visible symptoms and reverted fixes.
- **Next move.** Give one concrete action that would most help the user resume.
