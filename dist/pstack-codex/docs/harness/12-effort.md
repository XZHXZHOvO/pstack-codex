## Check reasoning effort

Use the matching `reasoning_effort` from [project preferences](15-project-preferences.md#project-preferences), defaulting to `xhigh` for all three assignments. Honor explicit user overrides. Pass the exact level separately from the model when the host, model, tool schema and history mode permit it. Do not automatically adjust by difficulty. If unsupported, disclose the gap and omit the field only when host defaults are acceptable. If the host rejected the level, confirm that no task started before retrying. Never silently raise the level.

Omission leaves the choice to the host. A model change can select a new default. For a requested level, compare the child's recorded turn `effort` or request `reasoning.effort` with that level. Report mismatches and mark missing evidence as unverified.
