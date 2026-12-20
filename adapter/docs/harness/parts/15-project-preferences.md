## Project preferences

Before dispatch and during setup, use the active package and the target project root. Read the plan without writing.

```sh
node "<package>/scripts/project-preferences.mjs" --project "<absolute-project-root>" --plan
```

The plan includes a file `revision` and three effective `roles`. Each missing model or effort defaults independently to `gpt-6.3-astra` or `xhigh`. Only model and effort are configurable. Read only the matching assignment. Explicit task instructions override project settings. Apply supported, authorized values as separate `spawn_agent` fields with `fork_turns: "none"` where supported. Respect the host's delegation, history, model and effort restrictions. Report blocked fields. If the plan cannot be read, report it and avoid assuming the user's choices.

**Setup only.** Add a version 1 JSON patch as one safely quoted argument to preview changes. Include only selected fields. Here the user wants to lower review effort without changing any models.

```sh
node "<package>/scripts/project-preferences.mjs" --project "<absolute-project-root>" --plan '{"version":1,"roles":{"review":{"reasoning_effort":"high"}}}'
```

Compare the revision with the original preview. If it changed, refresh the table before proceeding. Validate choices against available models and their effort levels. For a confirmed edit, replace `--plan` with `--apply "<revision>"` using the same patch. Use the exact preview revision, including `missing` for first creation. This updates only selected fields in `.codex/pstack.json`. Stop on conflicts. Never retry with a new revision without checking for other edits.

For updates retain the `Previous` JSON and the new SHA-256 in the setup receipt. On requested rollback use `--restore "<new-sha256>" '<previous-json>'` in place of the apply arguments. This restores prior values only while the updated file still matches. For new files use the setup instructions for undo.
