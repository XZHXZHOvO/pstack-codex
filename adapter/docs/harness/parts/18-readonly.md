## Read-only work

For an investigation, a read-only reviewer or a read-only workflow, check the effective permissions in the target session. Use an available read-only sandbox with no escalation for filesystem enforcement. In the CLI, select `--sandbox read-only` at session start. Omit unsupported child fields such as `readonly`. Never assume a child can be restricted independently or that a new history changes permissions.

Limit the brief to the named evidence. Use non-mutating reads only. Avoid file edits, stateful scripts and external writes, including via MCP. A shell sandbox alone cannot certify external tools. If enforcement is required but unavailable, report the missing isolation and skip that execution. For an ordinary investigation, inspect locally within the user's scope and distinguish voluntary restraint from enforced isolation. Never test writes against the user's files.
