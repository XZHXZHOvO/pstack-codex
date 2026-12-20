## Check reasoning effort

Set `reasoning_effort` only for a requested level supported by the selected model, the current `spawn_agent` schema and the history mode. Use the exact level without changing the model name. If unsupported, disclose the gap and omit the field when defaults are acceptable. If the host rejected the level, confirm that no task started before retrying. Never silently raise the level.

Omission leaves the choice to the host. A model change can select a new default. For a requested level, compare the child's recorded turn `effort` or request `reasoning.effort` with that level. Report mismatches and mark missing evidence as unverified.
