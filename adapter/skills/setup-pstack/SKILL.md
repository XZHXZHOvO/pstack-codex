---
name: setup-pstack
description: Initialize pstack-codex for this project before first use, or guide changes to project models and reasoning effort. Use for setup-pstack and project preference changes.
---

# Set up pstack-codex

Use this workflow alone. Guide the user in their language. Only the main agent asks questions. Do not delegate, install other plugins, change global settings, edit AGENTS.md or start the pending task during setup.

## Inspect without writing

Resolve the target project's absolute root from the workspace and user request. In a Git subdirectory use `git rev-parse --show-toplevel` in that project. Clarify an ambiguous target. Resolve the package root two directories above this SKILL.md. Never use the plugin cache as the project.

```sh
node "<package>/scripts/project-preferences.mjs" --project "<project>" --plan
```

Read the returned `initialized`, `revision` and three effective roles. Missing or legacy preferences require setup even if both agent files exist. Preserve legacy choices. Stop on malformed files. Check the available Codex tools, including `spawn_agent` and `list_agent_models` when present. Only offer models and efforts supported together. If a choice is unavailable, explain and ask for a supported alternative. If no catalog is available, label defaults unverified and never invent IDs. Respect any separate host authorization required for delegation or overrides.

## Guide and confirm

Show the target project and a table of current choices. Explain implementation (writing or fixing code), review (independent checks) and worker (other tasks such as collecting examples). The default for all three is GPT-6.3 Astra with `xhigh`. Changing models selects another model. Lowering effort asks the same model to spend less reasoning. Speed stays with Codex.

For first use, explain that confirmation installs two project roles in `.codex/agents/` and records completion in `.codex/pstack.json`, even with defaults. Offer to initialize with the displayed choices, adjust review or worker, or customize any role. Include a way to cancel. On subsequent runs show saved choices and edit only the requested fields. Never ask users to write JSON.

Use the available Codex question tool (`request_user_input` or `request_user_input_async`) when allowed in the current mode. Otherwise ask in chat. Reuse explicit answers. Keep partial answers and wait for missing decisions. Preview, cancellation, an unanswered question and a preselected option never authorize a write.

For changes, preview with `--plan '<patch>'`. A patch contains only selected fields, for example `{"version":1,"roles":{"review":{"reasoning_effort":"high"}}}`. Use `{"version":1,"roles":{}}` to keep all displayed values. Compare revisions. If the file changed, refresh and review the changes. Show the resulting table and intended writes before applying. Accept a single explicit confirmation when it covers the displayed choices. If no changes were requested on an initialized project, stop after the summary.

## Save and verify

Substitute both absolute paths and the exact preview revision (including `missing` for first creation). Quote the JSON as one argument. For confirmed initialization or an explicit role repair run:

```sh
node "<package>/scripts/project-preferences.mjs" --project "<project>" --setup "<revision>" '<patch>'
```

For a confirmed preference edit on an initialized project use `--apply` instead of `--setup`. Do not reinstall roles for such an edit.

Codex may protect the project's `.codex` directory even with workspace write access. Confirmation of choices does not grant filesystem permissions. Use the host's permitted approval flow for the exact confirmed command if required. If denied or unavailable, stop and report the blocked path and any partial receipts. Never report success or switch to a user directory. Stop on conflicts and never force an overwrite.

```sh
node "<package>/scripts/project-preferences.mjs" --project "<project>" --ready
```

Compare all three roles to the preview and verify initialized is true. Return the effective settings and installed, updated or unchanged paths. Keep the SHA-256 receipts and any Previous JSON for undo. Confirm native role registration only in a fresh trusted session. Explain how to start `$pstack-codex:poteto-mode` and adjust settings later with `$pstack-codex:setup-pstack`. Stop here.

On requested undo of an update use `--restore "<new-sha256>" '<previous-json>'` with the same helper and project. For a new installation remove only this run's Installed files with matching original paths and hashes, no links and no later edits. Keep preexisting files.
