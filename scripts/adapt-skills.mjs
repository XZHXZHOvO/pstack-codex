import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Codex discovers these directories only. Keep all sibling files for local routing.
export const publicSkills = ['poteto-mode', 'setup-pstack', 'poteto-help', 'sharpen', 'ketchup', 'teach']
const promptFor = name => '`$pstack:' + (publicSkills.includes(name) ? name : 'poteto-mode ' + name) + '`'

// The desktop CLI can drop the middle of a successful tool result. Split on whole UTF-8 lines.
export const readBudget = 7000
function readCommands(path, text) {
  const lines = text.match(/[^\n]*\n|[^\n]+$/g)
  const commands = []
  let start = 1, size = 0
  const emit = end => commands.push(`sed -n '${start},${end}p' "<package>/${path}"`)
  for (const [i, line] of lines.entries()) {
    const bytes = Buffer.byteLength(line)
    if (bytes > readBudget) throw Error(`Split long line at ${path}:${i + 1}`)
    if (size + bytes > readBudget) {
      emit(i)
      start = i + 1
      size = 0
    }
    size += bytes
  }
  emit(lines.length)
  return ['```sh', ...commands, '```'].join('\n')
}

// Setup and read-only help work before initialization. All task entries check the project.
function entry(header, name, guide, workflow) {
  if (name === 'poteto-help') return header + [
    '',
    '# Pstack help',
    '',
    'Help is available before project setup. Explain only. Do not start workflows, delegate, initialize or write files. Direct users to `$pstack:setup-pstack` before project work.',
    '',
    'Read the packaged help in separate calls. Resolve <package> two directories above this SKILL.md. Retry clipped ranges in smaller calls.',
    '',
    readCommands('skills/poteto-help/workflow.md', workflow),
    '',
    'For host-specific questions consult the [Codex guide](../../docs/harness/codex.md) and the relevant module as reference only.',
    ''
  ].join('\n')
  return header + [
    '',
    '# ' + name + ' · Pstack',
    '',
    'First resolve the target project root (Git root for a repository) and the package root two directories above this SKILL.md. Use absolute paths. Run only this read-only check before starting the workflow:',
    '',
    '```sh',
    'node "<package>/scripts/project-preferences.mjs" --project "<project>" --open ' + name,
    '```',
    '',
    'On failure stop. Explain the error and direct the user to `$pstack:setup-pstack` for this project. Do not write, delegate, open a workflow directly or start work with defaults.',
    '',
    'On success read the [Codex guide](../../docs/harness/codex.md) index once per task from this package. Read only the modules needed for the current step, each in its own call. Reuse them in this task.',
    '',
    guide,
    '',
    'Apply these mappings over upstream instructions. Even successful output can be clipped. Check --open and subsequent reads for omissions. Retry clipped ranges in smaller separate calls. Resolve workflow paths here.',
    ...(Buffer.byteLength(workflow) > readBudget ? [
      '',
      'Only if --open was clipped, recover the workflow in separate calls too.',
      '',
      readCommands('skills/' + name + '/workflow.md', workflow)
    ] : []),
    ''
  ].join('\n')
}

function replace(text, pattern, value) {
  if (!pattern.test(text)) throw Error('Upstream mapping no longer matches ' + pattern)
  return text.replace(pattern, () => value)
}

const proseTargets = /`CLAUDE\.md`, `\.cursor\/rules\/\*\*`, `\.cursor\/skills\/\*\*`/
const projectTargets = '`AGENTS.override.md`, `.agents/skills/**`'

function adaptWorkflow(name, body) {
  if (name === 'no-prose') return replace(body, proseTargets, projectTargets)
  if (['create-verification-skill', 'maintain-verification-skill'].includes(name)) {
    return replace(body, /\.cursor\/skills\/verify-/g, '.agents/skills/verify-')
  }
  if (name === 'show-me-your-work') {
    return replace(body, /Read this run's transcript .*?(?=Walk this run's rows)/,
      'Use visible evidence and authorized [Session history](../../docs/harness/codex.md#session-history) for this run only. Mark missing evidence unverified. ')
  }
  if (name === 'poteto-help') {
    const table = body.match(/## Pick a skill\n[\s\S]+?(?=Not in pstack:)/)?.[0]
    if (!table) throw Error('Missing help index')
    return [
      '# Pstack help',
      'Answer in the user’s language. Explain the steps without starting a task. Link the source of the answer. Adapt at most one [example](references/recipes.md) using the Codex prompts below.',
      'The complete menu is ' + publicSkills.map(promptFor).join(', ') + '. For internal workflows, type the name after `$pstack:poteto-mode` or describe the goal in plain language.',
      '## Setup and changes',
      'See the [Codex setup guide](../../docs/guide/01-setup.md). Every project needs `$pstack:setup-pstack` first. Run it again to change model or effort per assignment. A new trusted session may be needed to discover installed roles. Check the Codex guide before describing supported tools, history, cloud features or speed.',
      table.trim().replace('Pick a model for each role and a reasoning budget', 'Manage project models and effort')
        .replace('Name a skill directly', 'Use the exact prompt in the table')
        .replace('covered under principles below', 'listed in the poteto-mode Principles section')
        .replace('as cloud agents', 'with available Codex agents')
        .replace(/`\/([a-z-]+)`/g, (_, skill) => promptFor(skill)),
      '## Playbooks and principles',
      'Use the [poteto-mode entry](../poteto-mode/SKILL.md) and its Playbooks and Principles sections. A user can name a playbook in the task, for example “pause safely” or “run the eval playbook”. To steer a step, name a principle like “prove it works” and request the actual output. Check that any required verification skill is available.',
      '## Troubleshooting',
      'For missing preferences, suggest `$pstack:setup-pstack`. For blocked overrides, check permissions and available models. For competing writes use separate worktrees. For an unproven result, ask for direct verification. For recurring mistakes, suggest ' + promptFor('correct') + ' within the requested scope.',
      ''
    ].join('\n\n')
  }
  if (name === 'poteto-mode') {
    body = replace(body, /^Bundled skills live .*$/m,
      'Bundled skills live at `../<name>/SKILL.md` from this file. Include this file’s absolute path in every `poteto-agent` prompt.\n\nWhen the user specifies a bundled workflow after `$pstack:poteto-mode`, follow that workflow for the requested task. For an unclear match, consult the [skill table](../poteto-help/workflow.md#pick-a-skill) as a lookup only. Resolve names only to existing bundled entries. Follow the Codex guide for their project checks.')
    body = replace(body, /The operator's rules live in skills that only load from a slash command, so they reach another agent no other way\./,
      'Workers need the package instructions even when a skill is absent from the menu.')
    body = replace(body, /\*\*Use `subagent_type:[\s\S]+?(?=You own every subagent)/,
      'Follow the Codex guide for delegation, model selection and effort. Use the project settings returned by `--ready` for implementation, review or worker. Respect the user’s scope and host permissions. Use poteto-agent for direct playbook delegates and the specified workflow role for routed skills.\n\n')
    body = replace(body, /^- PR status → .*$/m,
      '- PR status, diff or review → a single read-only check under [PR permissions](../../docs/harness/codex.md#pr-permissions). For creation use **Opening a PR**. For ongoing PR work use **Babysit**.')
    body = replace(body, /^## Playbooks$/m,
      '## Playbooks\n\nThe index includes upstream files. Do not route to Shipping. Hand off at merge readiness.')
    body = replace(body, /^## Principles$/m,
      '- Prior work → follow [Session history](../../docs/harness/codex.md#session-history). For a named session or handoff use **Session pickup**. Pause only on request with **Pause safely**. For multiple chats use **recall**. For current-session lessons use **reflect**. For a personal mode use **automate-me**.\n\n## Principles')
    body = replace(body, /^\*\*Just do it\.\*\* .*$/m,
      '**Proceed within scope.** Use available tools for authorized work. A workflow cannot grant permission to publish changes, contact others or start scheduled work.')
    return body.replace('Task subagent', 'Codex subagent').replace('the todolist tool', 'the Codex task list')
  }
  if (name === 'swarm') {
    body = replace(body, /^3\. Pick the worker model .*$/m,
      '3. Use the worker preference from the Codex guide. For an explicitly requested model race, verify and name each available model first.')
    return replace(body, /^Spawn all N workers .*\n\nWhen a worker .*$/m,
      'Dispatch authorized independent assignments to general Codex agents up to the concurrency limit. Check the actual checkout for each worker. If separate or remote execution is required but unavailable, report the limitation.')
  }
  if (name === 'arena') {
    body = replace(body, /^3\. Pick the runners .*$/m,
      '3. Use the project implementation preference for candidates. Run at least two independent attempts when authorized. Report missing model diversity and use distinct models only when explicitly requested and supported.')
    return replace(body, /^After all Phase B candidates complete, .*$/m,
      'Check the available models once. Reuse the session list or call `list_agent_models` if available. If an authorized model comes from a different vendor than the parent model, ask one read-only judge to score each candidate by path against the rubric and recommend a base. If no model qualifies, the vendor is unclear or the judge fails, skip the judge and continue to Phase D. Note the skip briefly in the synthesis. Do not retry, change setup or ask the user to enable a judge.')
  }
  if (name === 'interrogate') return replace(body, /Read the `interrogate reviewers` line in place of `arena runners`\./,
    'Use the project review preference for the adversaries.')
  return body
}

// A Cursor loop may mean ordinary iteration. Keep it in the active turn unless the user asks for a schedule.
function adaptWakeups(next) {
  const edit = (file, pattern, value) => {
    const path = join(next, file)
    writeFileSync(path, replace(readFileSync(path, 'utf8'), pattern, value))
  }
  const book = (name, pattern, value) => edit('skills/poteto-mode/playbooks/' + name + '.md', pattern, value)
  book('autonomous-run', /^2\. Pick the wake mechanism .*$/m,
    '2. Check progress in the current chat. Watch for the relevant event if supported and authorized. Only for explicitly scheduled follow-ups, use a heartbeat under Scheduled tasks in the Codex guide. Recheck the exit condition on each wake.')
  book('autopilot-full', /On the operator's go, arm `\/loop 1h`/,
    'If the operator requests scheduled audits, use an hourly heartbeat under Scheduled tasks in the Codex guide')
  book('bug-fix', /Drive a long or stubborn hunt with Cursor's `\/loop` command\./,
    'Continue investigating in this chat. Only use a heartbeat for explicitly scheduled checks.')
  book('visual-parity', /`\/loop` per component until the diff is zero\./,
    'Iterate per component until the diff is zero. Only use a heartbeat for explicitly scheduled checks.')
  book('shipping', /under `\/loop` until/,
    'in this chat (use a heartbeat only for explicitly scheduled checks) until')

  const example = 'Check back in this chat every 30 minutes until done.'
  edit('skills/poteto-help/references/recipes.md', /\/loop until done\./, example)
  edit('skills/poteto-help/references/prompting.md', /give `\/loop` that predicate/,
    'include that predicate in any scheduled follow-up')
  const overnight = 'docs/guide/07-overnight.md'
  edit(overnight, /\/loop until done\./, example)
  edit(overnight, /^- `\/loop` is Cursor.*$/m,
    '- The requested interval authorizes a [current-chat heartbeat](../harness/codex.md#current-chat). Ordinary iteration needs no schedule.')
  edit(overnight, /^pstack ships this as a dormant .*$/m,
    'The upstream Slack automation pack is outside this plugin. See [Scheduled tasks](../harness/codex.md#scheduled-tasks) for supported local scheduling.')
  edit(overnight, /Give `\/loop` a predicate/, 'Give the agent a predicate')
  edit('docs/guide/10-recipes-and-pitfalls.md', /with pinned cards reading \/how, \/tdd, and \/loop/, 'with pinned recipe cards')
  edit('docs/guide/10-recipes-and-pitfalls.md', /gives `\/loop` nothing/, 'gives the agent nothing')
}

export function buildSkills(root, next, skills) {
  const guidePath = 'docs/harness/codex.md'
  const guide = readCommands(guidePath, readFileSync(join(next, guidePath), 'utf8'))
  for (const name of skills) {
    const dir = join(next, 'skills', name)
    const path = join(dir, 'SKILL.md')
    if (name === 'setup-pstack') {
      copyFileSync(join(root, 'adapter/skills/setup-pstack/SKILL.md'), path)
      continue
    }
    const source = readFileSync(path, 'utf8')
    let header = source.match(/^---\n[\s\S]*?\n---\n/)?.[0]
    if (!header || !/^[a-z0-9-]+$/.test(name)) throw Error('Unexpected skill entry ' + name)
    const override = join(root, 'adapter/skills', name, 'workflow.md')
    const body = existsSync(override) ? readFileSync(override, 'utf8') : adaptWorkflow(name, source.slice(header.length))
    if (publicSkills.includes(name)) {
      header = header.replace(/^description: .+$/m, line => line.replace(/\/([a-z-]+)/g,
        (text, skill) => publicSkills.includes(skill) ? '$pstack:' + skill : text))
    }
    if (name === 'automate-me' && existsSync(override)) {
      header = replace(header, /^description: .*$/m,
        'description: Draft or update a personal Codex mode skill from confirmed preferences and scoped work history. Use when asked to automate me or capture a working style.')
    }
    writeFileSync(join(dir, 'workflow.md'), body, { flag: 'wx' })
    writeFileSync(path, entry(header, name, guide, body))
  }
  for (const name of skills) {
    const text = readFileSync(join(next, 'skills', name, 'SKILL.md'))
    if (text.length >= 8000) throw Error('Skill entry too large for Codex: ' + name)
  }

  const books = join(next, 'skills/poteto-mode/playbooks')
  const overrides = join(root, 'adapter/skills/poteto-mode/playbooks')
  for (const file of readdirSync(books).filter(f => f.endsWith('.md'))) {
    const path = join(books, file)
    if (existsSync(join(overrides, file))) {
      copyFileSync(join(overrides, file), path)
      continue
    }
    const text = readFileSync(path, 'utf8')
    let mapped = text.replace(/using your configured [a-z-]+ model \(default `claude-opus-5-5-xhigh-fast`\)/g,
      'using the project implementation preference')
      .replaceAll('runs on `claude-opus-5-5-medium-fast`', 'uses the project worker preference')
      .replaceAll("Pick each subagent's reasoning level for the job, per the Subagents section.", 'Use the configured reasoning effort for each assignment.')
    if (file === 'authoring-a-skill.md') mapped = replace(mapped, /^1\. Use the \*\*create-skill\*\*.*$/m,
      '1. Follow [Skill changes](../../../docs/harness/codex.md#skill-changes) and use `skill-creator` if available.')
    if (file === 'eval.md') mapped = replace(mapped, /Read each candidate's local transcript .*?(?=Confirm treatment)/,
      'Use only authorized run evidence under [Session history](../../../docs/harness/codex.md#session-history). Mark unavailable checks unverified. ')
    if (mapped !== text) writeFileSync(path, mapped)
  }
  adaptWakeups(next)
  copyFileSync(join(root, 'adapter/docs/guide/01-setup.md'), join(next, 'docs/guide/01-setup.md'))
  const updateGuide = (file, pattern, value) => {
    const path = join(next, 'docs/guide', file)
    writeFileSync(path, replace(readFileSync(path, 'utf8'), pattern, value))
  }
  updateGuide('README.md', /^# The pstack guide$/m,
    '# The pstack guide\n\nUse `$pstack:poteto-help` for the [menu](../../skills/poteto-help/workflow.md#pick-a-skill). In Codex, [initialize each project](./01-setup.md) before work. For bundled skills outside the menu, translate slash examples like `/how` to `$pstack:poteto-mode how`. See the [Codex guide](../harness/codex.md) for tool mappings and limits. Upstream examples of history, automation and cloud services may be unavailable.')
  updateGuide('02-poteto-mode.md', /^Short works because .*$/m,
    'After [project setup](./01-setup.md), explicitly start each new task with `$pstack:poteto-mode` and describe your goal. The workflow supplies the playbook.')
  updateGuide('03-understand.md', /^\[`\/recall`\].*$/m,
    '[Recall](../../skills/recall/SKILL.md) checks the current project and requested interval under [Session history](../harness/codex.md#session-history). It reports unavailable sources and verifies decisions against current evidence.')
  updateGuide('03-understand.md', /^The \[Session pickup playbook\].*$/m,
    'The [Session pickup playbook](../../skills/poteto-mode/playbooks/session-pickup.md) uses the supplied handoff or one verified session. Recheck the current worktree and identify the first unfinished step. Old permissions do not carry over.')
  updateGuide('07-overnight.md', /^To stop a run on purpose, .*$/m,
    'Explicitly request a pause to use [Pause safely](../../skills/poteto-mode/playbooks/pause-safely.md). It leaves a redacted handoff in chat. Saving a file or committing needs separate authorization.')
  updateGuide('09-make-it-yours.md', /^You don't describe your style, .*$/m,
    '[Automate me](../../skills/automate-me/SKILL.md) drafts a personal Codex mode from confirmed preferences and scoped evidence. Review its destination and contents before saving. See [Skill changes](../harness/codex.md#skill-changes).')
  updateGuide('09-make-it-yours.md', /^Writing a skill matches .*$/m,
    'For a Codex skill, use the available `skill-creator` guidance. Check its description, links and behavior in a fresh session. Publishing needs separate authorization.')
  updateGuide('09-make-it-yours.md', proseTargets, projectTargets)
  updateGuide('04-design.md', /^The panel comes from .*$/m,
    'Use the current project preferences and confirm that the host supports any requested diversity. Ask for more candidates when the decision matters, fewer when it does not.')
  updateGuide('06-verify-and-ship.md', /\.cursor\/skills\/verify-/g, '.agents/skills/verify-')
  updateGuide('06-verify-and-ship.md', /^Apps change, and feature maps .*$/m,
    'Run this check once first. Only if the user requests recurring independent checks, follow [Standalone project runs](../harness/codex.md#standalone-project-runs). A scheduled check needs separate authorization for publishing changes.')
  updateGuide('06-verify-and-ship.md', /^\/maintain-verification-skill$/m, '$pstack:poteto-mode maintain-verification-skill')
  updateGuide('06-verify-and-ship.md', /^The \[Opening a PR playbook\].*$/m,
    'The [Opening a PR playbook](../../skills/poteto-mode/playbooks/opening-a-pr.md) prepares a short description and verification evidence. Follow [PR permissions](../harness/codex.md#pr-permissions) before pushing or opening anything. Opening a PR does not start monitoring.')
  updateGuide('06-verify-and-ship.md', /^Babysit watches the PR, .*$/m,
    'Babysit checks conflicts, review threads and CI in order. For one read-only report, use check mode. For recurring follow-ups in this chat, request a schedule and a stop condition. Specify which actions are authorized.')
  updateGuide('06-verify-and-ship.md', /^## Land the stack with Shipping\n[\s\S]*?(?=^Next: )/m,
    'The Codex workflow ends at the handoff. Shipping is outside its scope.\n\n')
  updateGuide('10-recipes-and-pitfalls.md', /^- \*\*Treating `auto` as a model slug.*$/m,
    '- **Using a model alias.** Use [project setup](./01-setup.md) to select a supported Codex model and effort for each assignment. Check the actual host permissions before dispatch.')
}
