## Select a model by assignment

Use the `implementation` preference for changes and `review` for independent evaluation. Use `worker` for other delegated tasks. These preferences are separate from `agent_type`. Omit `model` by default. Pass a different model only when the user explicitly requests it and the current tools permit it. A project preference alone cannot authorize a switch.

Check `spawn_agent` and, when available, `list_agent_models`. If there is no list, never guess a model ID. For a permitted override, use the exact identifier with `fork_turns: "none"` when supported. If a preference is unavailable or rejected before launch, disclose it and inherit only if the task allows that fallback. Never duplicate a possibly running task.

Compare each requested model with the child's turn metadata or outgoing request. If that evidence is unavailable, report the selection as unverified. Different task names do not establish model diversity. Different models from one provider do not satisfy a cross-provider review.
