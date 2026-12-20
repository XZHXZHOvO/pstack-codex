## Optional project preferences

During setup, skip this step unless the user explicitly supplies choices to save. Use the same project root as the role installer. Pass the requested version 1 JSON as one safely quoted argument. This example saves only a review effort of `high`.

```sh
node "<package>/scripts/project-preferences.mjs" --project "<absolute-project-root>" --init '{"version":1,"roles":{"review":{"reasoning_effort":"high"}}}'
```

The helper creates `.codex/pstack.json` once. Report installed, unchanged and conflicting files separately. Preserve existing files on errors.

## Read project preferences before dispatch

Where permitted, run `node "<package>/scripts/project-preferences.mjs" --project "<absolute-project-root>"` without `--init` for the target project. It validates the file and prints JSON without writing. A missing file yields empty roles. On errors, report the issue and ignore the file.

Use only the matching role (`implementation`, `review` or `worker`). Each may specify `model`, `reasoning_effort` and `service_tier` as identifiers (1–128 ASCII letters, digits or `._:+/-`, starting with a letter or digit). Omit absent fields for host defaults or inheritance. Preferences grant no authority to delegate or override settings. Respect the current request and applicable rules first. Check each override against actual host permissions, schema and availability. Omit unsupported or unverified overrides and report the limitation.
