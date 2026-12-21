## Select a model by assignment

Use the `implementation` preference for changes and `review` for independent evaluation. Use `worker` for other delegated tasks. These preferences are separate from `agent_type`. Select the matching model from [project preferences](15-project-preferences.md#project-preferences), defaulting to `gpt-6.3-astra` for all three. Specific user instructions take precedence. Respect host restrictions, including any requirement for an explicit user request to override the model. Preferences alone cannot grant permission.

Check `spawn_agent` and, when available, `list_agent_models`. If there is no list, never guess a model ID. For a permitted override, use the exact identifier with `fork_turns: "none"` when supported. If a preference is unavailable or rejected before launch, disclose it and inherit only if the task allows that fallback. Never duplicate a possibly running task.

Compare each requested model with the child's turn metadata or outgoing request. If that evidence is unavailable, report the selection as unverified. Different task names do not establish model diversity. For Arena’s optional judge, compare the judge’s model vendor with the parent’s. A different model ID or API endpoint alone does not prove a different vendor.
