## Project preferences

Before dispatch, use the active package and the target project root. Read the plan without writing.

```sh
node "<package>/scripts/project-preferences.mjs" --project "<absolute-project-root>" --ready
```

The result includes a file `revision` and three effective `roles`. Each missing model or effort defaults independently to `gpt-6.3-astra` or `xhigh`. Only model and effort are configurable. Read only the matching assignment. Explicit task instructions override project settings. Apply supported, authorized values as separate `spawn_agent` fields with `fork_turns: "none"` where supported. Respect the host's delegation, history, model and effort restrictions. Report blocked fields. On failure stop before dispatch and direct the user to `$pstack-codex:setup-pstack`.
