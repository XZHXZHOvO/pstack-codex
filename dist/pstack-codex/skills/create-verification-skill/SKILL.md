---
name: create-verification-skill
description: "Generate a project-local verification skill that drives your app the way a user does — any language, framework, or platform. Use for /create-verification-skill, \"make a control skill for this repo\", or when a project has no scripted way to prove UI/CLI/service behavior."
disable-model-invocation: true
---

# create-verification-skill · Pstack

First resolve the target project root (Git root for a repository) and the package root two directories above this SKILL.md. Use absolute paths. Run only this read-only check before starting the workflow:

```sh
node "<package>/scripts/project-preferences.mjs" --project "<project>" --open create-verification-skill
```

On failure stop. Explain the error and direct the user to `$pstack:setup-pstack` for this project. Do not write, delegate, open a workflow directly or start work with defaults.

On success read the [Codex guide](../../docs/harness/codex.md) index once per task from this package. Read only the modules needed for the current step, each in its own call. Reuse them in this task.

```sh
sed -n '1,95p' "<package>/docs/harness/codex.md"
```

Apply these mappings over upstream instructions. Even successful output can be clipped. Check --open and subsequent reads for omissions. Retry clipped ranges in smaller separate calls. Resolve workflow paths here.
