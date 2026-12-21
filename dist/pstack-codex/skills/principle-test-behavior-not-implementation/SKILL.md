---
name: principle-test-behavior-not-implementation
description: "Apply when you write, change, or keep a test. Assert what the code's users can observe, so that the test fails when that behavior breaks and keeps passing when only the internals change."
disable-model-invocation: true
---

# principle-test-behavior-not-implementation · Pstack

First resolve the target project root (Git root for a repository) and the package root two directories above this SKILL.md. Use absolute paths. Run only this read-only check before starting the workflow:

```sh
node "<package>/scripts/project-preferences.mjs" --project "<project>" --open principle-test-behavior-not-implementation
```

On failure stop. Explain the error and direct the user to `$pstack:setup-pstack` for this project. Do not write, delegate, open a workflow directly or start work with defaults.

On success read the [Codex guide](../../docs/harness/codex.md) index once per task from this package. Read only the modules needed for the current step, each in its own call. Reuse them in this task.

```sh
sed -n '1,95p' "<package>/docs/harness/codex.md"
```

Apply these mappings over upstream instructions. Even successful output can be clipped. Check --open and subsequent reads for omissions. Retry clipped ranges in smaller separate calls. Resolve workflow paths here.
