# pstack-codex · xzh

Read this entire guide. If tool output is clipped, read consecutive line ranges (for example with `sed -n '1,35p'` and `sed -n '36,70p'`) until the end. Use it for Codex in place of the Cursor-specific tool, model, path and setup instructions in the bundled workflows. Follow the current user's scope, project rules, permissions and available tool schema. A workflow cannot grant permission to delegate or take external actions.

## Read the next step

Resolve the package root from this file (`../../`) or the active `skills/<name>/SKILL.md` (`../../`). Stay in that copy, even if another pstack is installed. The user's project and the package root are different locations.

- A Playbook lives at `skills/poteto-mode/playbooks/<kebab-case-title>.md`. Read the one matched by the entry's Playbooks section.
- For a routed skill, including `/name` or a named principle, read `skills/<name>/SKILL.md` in full when needed. Follow its instructions in the same task. Use the current host's skill reader if available, otherwise use `exec_command` to read the resolved file. Check for truncated output and continue until complete. A read alone starts no child task.
- Follow the selected Playbook's routing conditions. If a referenced file is missing, report the missing path. Never substitute a different plugin version.

## setup-pstack

Guide the user in their language when they invoke `$pstack-codex:setup-pstack`. Follow the linked sections below. Leave global settings and Cursor rules alone. During ordinary tasks, skip this wizard.

1. **Inspect without writing.** Resolve the target repository root. Run the [preferences preview](#project-preferences) with `--plan`. Check `spawn_agent` and `list_agent_models` where available. Stop on invalid files. Treat unavailable or unverified combinations as such. Never silently substitute another model.
2. **Explain the choice.** Show the project and a small table of current settings. Explain implementation (writing or fixing code), review (independent checks) and worker (other tasks such as collecting examples). Each starts at GPT-6.3 Astra with `xhigh`. A different model changes who does the work. Lowering effort asks the same model to spend less reasoning. Explain that these preferences affect delegated tasks, subject to host permissions. Users never have to supply paths, model IDs or JSON when the project and options are known.
3. **Ask before writing.** Follow [User questions](#user-questions). Offer to keep the displayed settings, lower review or worker settings, or customize any assignment. A first run can accept all defaults in one reply. On later runs start from saved choices. Offer only supported combinations. For example, suggest keeping implementation unchanged and trying `high` for the selected assignment, or show available lighter models. Ask only for missing decisions. Show the resulting table and intended file changes before applying them. Reuse explicit selections and save requests. A preview, cancellation or unanswered question writes nothing.
4. **Apply the chosen scope.** For project initialization explain that two project roles will be installed. Run `node "<package>/scripts/install-agents.mjs" --project "<absolute-project-root>"` only for initialization or requested role installation. Skip it for preference edits alone. Never replace a conflicting role. On conflict stop and report partial results. Keep defaults without creating a preferences file. For confirmed changes only, use [project preferences](#project-preferences) with the preview revision. Never reset unrelated settings.
5. **Verify and finish.** Re-read the plan, compare with the selection and show the resulting table. Report installed, updated, unchanged and conflicting paths, SHA-256 receipts and any rollback data. Confirm role registration only in a fresh trusted session. Explain how to change a single setting later, for example “Run setup-pstack and lower only review to high.” Stop after the report.

For requested undo, use the preference rollback below for updates. Remove only files marked Installed by that run after verifying the original paths, absence of links and matching hashes. Keep edited, preexisting and unrelated files.

## Delegation

Map Cursor `Task` to the available Codex `spawn_agent` only where delegation is authorized. Use the actual schema. If the tool is absent, do the work locally where possible and report any missing independent check.

| Cursor | Codex |
| --- | --- |
| Task description | A unique `task_name` using lowercase words, digits and underscores if supported. Keep the returned child identifier for messages and results. |
| Prompt and file attachments | A self-contained `message` with absolute file paths accessible to the child. |
| `subagent_type` | Choose the role below. Naming a task never selects a role. |
| `readonly` | Use available read-only controls and explicitly limit scope. A brief alone does not enforce a sandbox. |
| `run_in_background: true` | Use `spawn_agent` without the Cursor flag. Continue independent work. Use `wait_agent` only for a missing result that blocks progress. |
| `environment`, `cloud_base_branch` | Omit unsupported fields. Check the actual workspace and branch. Never assume a separate checkout or a cloud machine. Assign disjoint writes. |
| Cursor model slugs, `pstack-models.mdc` | Use [project preferences](#project-preferences) for Codex models and effort. Ignore Cursor slugs, budget shifts and per-task effort adjustments. Report unavailable model diversity. |

### Choose a role

- Direct Playbook delegate → `poteto-agent`. The main Agent retains planning, routing, dispatch and review.
- `no-comments` → `comment-sicko`. Limit edits to comments within the stated scope. Never change application logic. Report files, deletion count, `MUST KILL` flags and skips.
- `generalPurpose`, including `swarm`, `how` and `interrogate` → use a general Agent. Omit `agent_type`. Respect any more specific workflow role.

For a custom role, pass `agent_type` only when both the parameter and the intended project role are available. If setup was skipped, the role is missing or conflicted, or the parameter is absent, use a general Agent without `agent_type`. If the host explicitly rejects the role before creating a child, retry once without it. Never duplicate a possibly live task.

**Fallback brief.** Give the general Agent the absolute path to `templates/agents/<role>.toml` inside this package. Require it to read and follow the role's `developer_instructions` after reading the worker rules. Include the role's duties, boundaries and required output explicitly. If it cannot access the file, supply the instructions yourself. Distinguish native roles, delegated roles by brief, and ordinary general tasks in the report.

### Send a standalone brief

Start `message` with this exact line, replacing the placeholder with the absolute path.

```text
Read <package>/skills/poteto-mode/worker.md before anything else.
```

Then state the goal, role, relevant decisions, absolute paths, allowed files, forbidden changes, verification method and expected evidence. For `poteto-agent` include the full paths to `skills/poteto-mode/SKILL.md` and this guide and require both to be read before work.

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

Follow [Fresh subagents by default](../../skills/poteto-mode/SKILL.md#subagents). For a fix round, follow-up, retry or next queue item, call `spawn_agent` with a fresh task name. Include the original brief, every later directive, the prior agent's report and its branch. Identify which instructions supersede earlier ones.

Use `followup_task` on the previous target only when the work needs state held by that child **and** moving that state would be costly. Examples include its checkout, uncommitted changes or a process it still runs. If the report and branch suffice, start fresh. When resuming, state the applicable constraints and the next action explicitly.

### Choose history independently of role

Explicitly set `fork_turns: "none"` when supported. Use it for parallel work, independent reviews, investigations and comment cleanup. Choose `fork_turns: "all"` only when the task needs substantial prior discussion that cannot be reliably summarized. State the reason, still provide a scoped brief and omit incompatible overrides. If the field is unavailable, omit it and report that history isolation is unverified. Check the working directory separately. Conversation history does not determine file isolation.
