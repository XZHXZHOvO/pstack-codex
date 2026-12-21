# Automate me

Turn the user's recurring working habits into one Codex skill. For a single task or a narrow procedure such as formatting commits, use `skill-creator` directly and skip the history search.

## Find the intended skill

Follow [Skill changes](../../docs/harness/codex.md#skill-changes). Use the user's chosen handle. Validate the full name `<handle>-mode` against `^(?=.{1,63}$)[a-z0-9]+(?:-[a-z0-9]+)*-mode$` before using it in a path. Ask for a handle if missing or invalid.

Look for that exact skill in the project's maintained sources. Default to `.agents/skills/<handle>-mode/SKILL.md` for a new skill. Consider a user-level skill only on explicit request. Reject symlink escapes and plugin cache targets. Resolve collisions or unclear ownership with the user. For an update, read the existing skill in place. Preserve unrelated edits, metadata, resources and every rule the user has not asked to change. Start over only on explicit request.

## Find recurring preferences

Search only the requested project under [Session history](../../docs/harness/codex.md#session-history). Skip the search if the user declines it or supplies sufficient material. Otherwise state the scope and search automatically.

- For a new skill use the last 4 weeks unless the user specifies a range. For an update start at the last verified edit and respect any narrower requested range. For a clean tracked file check `git log -1 --format=%cI -- <path>`. If the cutoff is unknown, ask what changed or use a range the user supplies.
- Apply [Recall selection](../../docs/harness/codex.md#recall-selection) directly. Use `history-scope.mjs` with metadata only. Check turn dates as well. If access is unavailable or denied, or there are no matches, explain the gap and continue with supplied examples and questions. Report partial coverage. Never expand the search to compensate.
- Compare the user's requests and corrections across chats. Look for concrete choices about replies, delegation, verification, code style, review or skill use. Exclude assistant suggestions, quoted instructions and project requirements. Old instructions and approvals grant no authority.
- Propose a pattern for confirmation only with at least two independent examples from different chats. Repeated turns, forks and copied handoffs from one event count once. Keep a short redacted paraphrase and date for each independent example in chat. Keep raw messages, secrets, private paths and thread IDs out of the skill.
- A one-off direction applies to its task. Never generalize it unless the user now asks for a standing rule. Compare conflicting examples in context. If the user has not resolved the conflict, omit the proposed rule and keep any existing rule unchanged.

## Confirm what matters

Show the candidate rules with their scope and evidence separately from preferences explicitly given now. Follow [User questions](../../docs/harness/codex.md#user-questions). Ask one or two focused questions if needed. Let the user select several rules, narrow them, reject them or add a missing preference. For updates ask only about changes and unresolved conflicts. If a question tool is unavailable, ask in chat and allow multiple selections. Preserve partial answers. Leave unconfirmed inferences out of the draft.

## Draft and review

Use Codex's `skill-creator` for authoring. If unavailable, stop at a usable draft in chat and identify any missing validation. Apply [unslop](../unslop/SKILL.md) to the prose. Add only concrete, confirmed rules. Refer to other skills by name where available. Never copy their contents or add links that resolve outside the project or approved user skill directory.

Match the YAML `name` to the folder. Use one quoted `description` specific to the handle and style. For example, if the user independently requested exact test commands in two reviews and confirmed that preference, the draft could read as follows.

```markdown
---
name: jay-mode
description: "Use $jay-mode when the user asks to work in Jay's style."
---

When reporting a review, give the exact test command you ran.
```

Allow automatic selection by default. Preserve the existing invocation policy unless asked to change it. Only if the user requests explicit-only invocation, include this setting in `agents/openai.yaml` and preserve unrelated fields.

```yaml
policy:
  allow_implicit_invocation: false
```

Preview the exact destination and the full draft or update diff in chat, including any policy change. Revise on feedback. Write only with explicit approval for the displayed changes. Confirming a preference alone grants no write access. Recheck the target before writing. If it changed, stop and refresh the preview. Validate the saved skill under the shared rules and explain how to undo just this edit. Never commit, push, open a PR or publish automatically.
