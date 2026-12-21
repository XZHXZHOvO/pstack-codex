## Delegation

Map Cursor `Task` to the available Codex `spawn_agent` only where delegation is authorized. Use the actual schema. If the tool is absent, do the work locally where possible and report any missing independent check.

Before each `spawn_agent`, read [Rule scope and precedence](14-rule-scope.md#rule-scope-and-precedence) and check the rules for this assignment. Pass a working directory field only if supported.

| Cursor | Codex |
| --- | --- |
| Task description | A unique `task_name` using lowercase words, digits and underscores if supported. Keep the returned child identifier for messages and results. |
| Prompt and file attachments | A self-contained `message` with absolute file paths accessible to the child. |
| `subagent_type` | Choose the role below. Naming a task never selects a role. |
| `readonly` | Use available read-only controls and explicitly limit scope. A brief alone does not enforce a sandbox. |
| `run_in_background: true` | Use `spawn_agent` without the Cursor flag. Continue independent work. Use `wait_agent` only for a missing result that blocks progress. |
| `environment`, `cloud_base_branch` | Omit unsupported fields. Check the actual workspace and branch. Never assume a separate checkout or a cloud machine. Assign disjoint writes. |
| Upstream model rules | Use [project preferences](15-project-preferences.md#project-preferences) for Codex models and effort. Ignore Cursor slugs, budget shifts and per-task effort adjustments. Report unavailable model diversity. |

### Choose a role

- Direct Playbook delegate → `poteto-agent`. The main Agent retains planning, routing, dispatch and review.
- `no-comments` → `comment-sicko`. Limit edits to comments within the stated scope. Never change application logic. Report files, deletion count, `MUST KILL` flags and skips.
- `generalPurpose`, including `swarm`, `how` and `interrogate` → use a general Agent. Omit `agent_type`. Respect any more specific workflow role.

For a custom role, pass `agent_type` only when both the parameter and the intended project role are available. After successful setup, if the role is unavailable or the parameter is absent, use a general Agent without `agent_type`. If the host explicitly rejects the role before creating a child, retry once without it. Never duplicate a possibly live task.

**Fallback brief.** Give the general Agent the absolute path to `templates/agents/<role>.toml` inside this package. Require it to read and follow the role's `developer_instructions` after reading the worker rules. Include the role's duties, boundaries and required output explicitly. If it cannot access the file, supply the instructions yourself. Distinguish native roles, delegated roles by brief, and ordinary general tasks in the report.

### Send a standalone brief

Start `message` with this exact line, replacing the placeholder with the absolute path.

```text
Read <package>/skills/poteto-mode/worker.md before anything else.
```

Then state the goal, role, relevant decisions, absolute working directory, absolute paths to allowed files, forbidden changes, verification method and expected evidence. Include only the applicable constraints for each allowed path and identify the deciding scope for any conflict.

Require the child to verify its working directory and rules before work, setting the directory per command if needed. If a mismatch remains, the child must report it to the parent and pause only the affected work.

For `poteto-agent` include the full paths to `skills/poteto-mode/SKILL.md` and `docs/harness/codex.md`. Require the child to follow the entry, including its project check, and read the returned workflow, index and applicable modules before work.

### Choose history independently of role

Explicitly set `fork_turns: "none"` when supported. Use it for parallel work, independent reviews, investigations and comment cleanup. Choose `fork_turns: "all"` only when the task needs substantial prior discussion that cannot be reliably summarized. State the reason, still provide a scoped brief and omit incompatible overrides. If the field is unavailable, omit it and report that history isolation is unverified. Check the working directory separately. Conversation history does not determine file isolation.
