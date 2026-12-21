## Skill changes

Show the proposed change, exact destination and evidence before applying it. Honor existing explicit approval for that scope. Until authorized, return a redacted draft in chat. A request for suggestions alone grants no write access. Never put private examples, chat IDs or secrets in a skill.

Use the verified project's `.agents/skills/<name>/` for new project skills. Never install Codex skills in `.cursor/skills/`. Use a user-level destination only when requested. Resolve the real target and check for name collisions. Reject path traversal, symlink escapes and writes to plugin caches or generated packages. For a packaged skill, locate the maintained source or propose a distinct, self-contained project skill. Never copy a plugin entry that depends on missing relative resources.

For approved edits, recheck the original contents and stop if they changed. Keep the previous version or an inverse patch and record newly created paths. Preserve unrelated edits and invocation settings. Validate name, description, links and discovery where available. Report what changed, what was verified and how to undo only these changes. Revert only if the saved result still matches. Never stage, commit, push or open a PR as a side effect.
