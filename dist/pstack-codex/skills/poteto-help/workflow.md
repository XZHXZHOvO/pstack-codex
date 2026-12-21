# Pstack help

Answer in the user’s language. Explain the steps without starting a task. Link the source of the answer. Adapt at most one [example](references/recipes.md) using the Codex prompts below.

The complete menu is `$pstack:poteto-mode`, `$pstack:setup-pstack`, `$pstack:poteto-help`, `$pstack:sharpen`, `$pstack:ketchup`, `$pstack:teach`. For internal workflows, type the name after `$pstack:poteto-mode` or describe the goal in plain language.

## Setup and changes

See the [Codex setup guide](../../docs/guide/01-setup.md). Every project needs `$pstack:setup-pstack` first. Run it again to change model or effort per assignment. A new trusted session may be needed to discover installed roles. Check the Codex guide before describing supported tools, history, cloud features or speed.

## Pick a skill

The default answer is `$pstack:poteto-mode`, which runs most of the others when its steps need them. Use the exact prompt in the table when the user wants more or less of something than the playbook gives. Read the skill before you recommend it, and give one example prompt.

| The user wants to | Skill |
|---|---|
| Do any non-trivial task with rigor | [`$pstack:poteto-mode`](../poteto-mode/SKILL.md) |
| Check that the agent understood their goal and the problem before it starts | [`$pstack:poteto-mode in-your-own-words`](../in-your-own-words/SKILL.md) |
| Get a prompt rewritten deeper, not bigger, before sending it: what a top professional would add, their raw material and methods, and an outside check. It returns the prompt and doesn't do the task | [`$pstack:sharpen`](../sharpen/SKILL.md) |
| Learn the expert words for what they're building, including words borrowed from neighboring fields, with every cited source checked, and get their description rewritten with them | [`$pstack:poteto-mode reframe`](../reframe/SKILL.md) |
| Know how code works now, or where new code should live | [`$pstack:poteto-mode how`](../how/SKILL.md) |
| Know why code is shaped this way, or where a number came from | [`$pstack:poteto-mode why`](../why/SKILL.md) |
| Understand a change or subsystem, explained plainly | [`$pstack:teach`](../teach/SKILL.md) |
| Catch up on their own recent work on a topic | [`$pstack:poteto-mode recall`](../recall/SKILL.md) |
| Catch up on what changed in this chat since their last message, in plain words and small visuals, with every item waiting on them listed and decidable from the reply alone | [`$pstack:ketchup`](../ketchup/SKILL.md) |
| Catch up like `$pstack:ketchup`, in a short subtitled video of slides, with the waiting calls as text under it | [`$pstack:poteto-mode ketchup-video`](../ketchup-video/SKILL.md) |
| Know what a small diff could break outside itself | [`$pstack:poteto-mode blast-radius`](../blast-radius/SKILL.md) |
| Settle types and module shape before code that crosses a function boundary | [`$pstack:poteto-mode architect`](../architect/SKILL.md) |
| Get several attempts at one brief, merged into the best one | [`$pstack:poteto-mode arena`](../arena/SKILL.md) |
| Run parallel checks over slices, or race workers, with available Codex agents | [`$pstack:poteto-mode swarm`](../swarm/SKILL.md) |
| Have different models review a diff and try to break it | [`$pstack:poteto-mode interrogate`](../interrogate/SKILL.md) |
| Fix a bug test-first when a cheap local test exists | [`$pstack:poteto-mode tdd`](../tdd/SKILL.md) |
| Apply TypeScript rules to `.ts` or `.tsx` work | [`$pstack:poteto-mode typescript-best-practices`](../typescript-best-practices/SKILL.md) |
| Strip comments before review, using a reviewer that didn't write them | [`$pstack:poteto-mode no-comments`](../no-comments/SKILL.md) |
| Clean AI tells out of prose | [`$pstack:poteto-mode unslop`](../unslop/SKILL.md) |
| Write docs, an RFC, a README, a PR description, or a commit message to a standard | [`$pstack:poteto-mode technical-writing`](../technical-writing/SKILL.md) |
| Hear the last reply again in plain words | [`$pstack:poteto-mode bro`](../bro/SKILL.md) |
| Give agents a scripted way to drive the app and prove behavior | [`$pstack:poteto-mode create-verification-skill`](../create-verification-skill/SKILL.md) |
| Bring a verification skill and its feature map back in line with the app | [`$pstack:poteto-mode maintain-verification-skill`](../maintain-verification-skill/SKILL.md) |
| Formally verify a race, invariant, or other property that tests rarely reach | [`$pstack:poteto-mode create-formal-verification-skill`](../create-formal-verification-skill/SKILL.md) |
| Bring a formal verification back in line after the code it covers changed, and learn whether a failure is drift or a bug | [`$pstack:poteto-mode maintain-formal-verification-skill`](../maintain-formal-verification-skill/SKILL.md) |
| Show a TLA+ model or a Lean 4 proof as Mermaid charts, with the shortest path to each rule break or unproven gap | [`$pstack:poteto-mode statechart`](../statechart/SKILL.md) |
| Vet a performance number before reporting or acting on it | [`$pstack:poteto-mode benchmark-checklist`](../benchmark-checklist/SKILL.md) |
| Run a large or cross-cutting change, or one to review after stepping away | [`$pstack:poteto-mode figure-it-out`](../figure-it-out/SKILL.md) |
| Keep a decision log during a run, and review it afterward | [`$pstack:poteto-mode show-me-your-work`](../show-me-your-work/SKILL.md) |
| Manage project models and effort | [`$pstack:setup-pstack`](../setup-pstack/SKILL.md) |
| Turn their own working habits into a personal mode skill | [`$pstack:poteto-mode automate-me`](../automate-me/SKILL.md) |
| Turn what a finished task taught into skill edits | [`$pstack:poteto-mode reflect`](../reflect/SKILL.md) |
| Stop agents from repeating the same mistakes in this repo | [`$pstack:poteto-mode correct`](../correct/SKILL.md) |
| Audit agent-facing prose, replace enforceable rules with code and checks, and prune the rest by blinded ablation | [`$pstack:poteto-mode no-prose`](../no-prose/SKILL.md) |
| Build a page whose buttons wake a Grok Bot over a webhook | [`$pstack:poteto-mode make-bot-ui`](../make-bot-ui/SKILL.md) |
| Find their way around pstack | `$pstack:poteto-help` |

If a skill directory next to this one is missing from the table, read its frontmatter and route by its description. The `principle-*` directories are listed in the poteto-mode Principles section.

Close calls:

- `$pstack:poteto-mode how` explains what the code does. `$pstack:poteto-mode why` explains the reasons. `$pstack:teach` runs one or both and explains the result plainly.
- `$pstack:poteto-mode arena` gives every worker the same brief and merges the best parts. `$pstack:poteto-mode swarm` splits work into slices or a race and returns one report.
- `$pstack:poteto-mode interrogate` reviews the diff. `$pstack:poteto-mode blast-radius` looks for breakage outside the diff and proves the one fact that makes the change safe.
- `$pstack:poteto-mode recall` rebuilds context across recent chats. `$pstack:ketchup` covers only this chat since the user's last message. Resuming one specific chat or branch is the Session pickup playbook.
- `$pstack:poteto-mode figure-it-out` designs one rigorous run. The Autonomous run playbook drives one task to a finish condition.
- `$pstack:poteto-mode correct` starts from recurring agent mistakes and encodes fixes. `$pstack:poteto-mode no-prose` audits existing docs, rules, and skills top-down and deletes prose that fails blinded ablation.

## Playbooks and principles

Use the [poteto-mode entry](../poteto-mode/SKILL.md) and its Playbooks and Principles sections. A user can name a playbook in the task, for example “pause safely” or “run the eval playbook”. To steer a step, name a principle like “prove it works” and request the actual output. Check that any required verification skill is available.

## Troubleshooting

For missing preferences, suggest `$pstack:setup-pstack`. For blocked overrides, check permissions and available models. For competing writes use separate worktrees. For an unproven result, ask for direct verification. For recurring mistakes, suggest `$pstack:poteto-mode correct` within the requested scope.

