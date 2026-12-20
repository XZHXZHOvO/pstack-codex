# Start with pstack-codex

Install the Codex package from the repository README. In each project, start with `$pstack-codex:setup-pstack`. The [setup skill](../../skills/setup-pstack/SKILL.md) previews settings and waits for your choice. Cancelling leaves the project unchanged.

Confirm the defaults or customize the model and reasoning effort separately for implementation, review and worker tasks. Setup installs project roles, writes `.codex/pstack.json` and enables execution checklists in the project's `.codex/config.toml` unless you opt out. Open a new trusted session to discover the roles and tools. Use Plan mode to discuss proposals and the default mode to track execution.

After initialization, start a task with `$pstack-codex:poteto-mode`. To adjust a setting, say “Use `$pstack-codex:setup-pstack` to lower only review effort to high.” The other assignments stay unchanged. A change to project preferences takes effect on the next authorized dispatch. Model availability and permissions depend on Codex.
