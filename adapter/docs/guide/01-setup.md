# Start with pstack-codex

Install the Codex package from the repository README. In each project, start with `$pstack-codex:setup-pstack`. The [setup skill](../../skills/setup-pstack/SKILL.md) previews settings and waits for your choice. Cancelling leaves the project unchanged.

Confirm the defaults or customize the model and reasoning effort separately for implementation, review and worker tasks. Setup installs project roles and writes `.codex/pstack.json`. No user preferences are required. Open a new trusted session to discover the roles.

After initialization, start a task with `$pstack-codex:poteto-mode`. To adjust a setting, say “Use `$pstack-codex:setup-pstack` to lower only review effort to high.” The other assignments stay unchanged. A change to project preferences takes effect on the next authorized dispatch. Model availability and permissions depend on Codex.
