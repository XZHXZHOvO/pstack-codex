## External workflow checks

Check the current host's enabled skill list for the exact `cursor-team-kit` skill and verify its origin. A source folder or a plugin listing alone cannot run a skill. If available and authorized, follow its instructions within scope. Otherwise name the missing skill and report the substitute, evidence and coverage gaps. Do not install dependencies automatically.

| Missing skill | Local check |
| --- | --- |
| `deslop` | Review the scoped diff against the intended base for redundant comments, type escapes, unusual guards and needless nesting. Use `git diff --check` and rerun relevant tests. Edit only when authorized. `unslop` edits prose. |
| `control-cli` | Reproduce with a disposable fixture and the actual command. Compare input, exit status, stdout and stderr before and after. Interactive behavior needs a terminal test. |
| `control-ui` | Use an authorized project browser or UI test to exercise the matching user journey. Record the build, visible result and evidence. If unavailable, leave UI verification open. |

A substitute cannot satisfy an explicit requirement for the original tool, an independent reviewer or a shipping verdict. Never post, merge or deploy on the strength of a fallback.
