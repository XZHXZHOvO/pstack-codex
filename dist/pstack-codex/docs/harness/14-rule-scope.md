## Rule scope and precedence

Keep personal defaults in `$CODEX_HOME/AGENTS.md` (normally `~/.codex/AGENTS.md`) and shared instructions in the project's `AGENTS.md`. Setup leaves both untouched. Under the standard Git layout, a fresh Codex session loads personal rules first, then project rules from the repository root down to its starting directory. At each level a nonempty `AGENTS.override.md` replaces the local `AGENTS.md`. Rules from sibling directories and other repositories do not apply.

Respect host constraints and the user's current instructions. For conflicting file rules, apply the closest rule within its subtree and retain compatible parent rules. Check deeper instructions before editing there. Report which scope decided a conflict. Start a fresh session after changing rules to verify what loaded.

Before delegating, verify each child's target project root and working directory. Check rules from that root to the working directory and separately to each allowed path, including deeper instructions the session may have missed. Keep each subtree's constraints local to its paths. Repeat the check when the project or scope changes.
