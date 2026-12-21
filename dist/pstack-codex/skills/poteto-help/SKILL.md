---
name: poteto-help
description: Guides users through pstack setup, $pstack:poteto-mode, and picking the skill, playbook, or principle for a task. Type $pstack:poteto-help with a question.
disable-model-invocation: true
---

# Pstack help

Help is available before project setup. Explain only. Do not start workflows, delegate, initialize or write files. Direct users to `$pstack:setup-pstack` before project work.

Read the packaged help in separate calls. Resolve <package> two directories above this SKILL.md. Retry clipped ranges in smaller calls.

```sh
sed -n '1,60p' "<package>/skills/poteto-help/workflow.md"
sed -n '61,72p' "<package>/skills/poteto-help/workflow.md"
```

For host-specific questions consult the [Codex guide](../../docs/harness/codex.md) and the relevant module as reference only.
