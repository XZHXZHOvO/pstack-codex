// Generate an initial checklist from this package. The workflow owns all later status changes.
import { readFileSync } from 'node:fs'

const [, , name, format] = process.argv
if (!/^[a-z]+(?:-[a-z]+)*$/.test(name ?? '') || (format !== undefined && format !== '--json') || process.argv.length > 4) {
  throw Error('Usage: playbook-steps.mjs <playbook-or-phase-skill> [--json]')
}

const read = path => readFileSync(new URL('../skills/' + path, import.meta.url), 'utf8').trim()
const playbook = name => read('poteto-mode/playbooks/' + name + '.md')

function entries(name) {
  if (['arena', 'swarm', 'figure-it-out'].includes(name)) {
    const phases = read(name + '/workflow.md').match(/^## Phase .+$/gm).map(line => line.slice(3))
    if (name === 'figure-it-out') phases.unshift('Read the Principles section of poteto-mode')
    return phases
  }

  const body = playbook(name)
  if (name === 'opening-a-pr') return body.split('\n\n').slice(2) // Three action paragraphs follow the heading and preface.
  if (name === 'babysit') return body.match(/^- .+$/gm).map(line => line.slice(2))
  const steps = body.match(/^(?: *\d+\.| +-) .+$/gm)?.map(line => line.replace(/^( *)(?:\d+\.|-) /, '$1')) ?? []
  if (!steps.length) throw Error('No steps in ' + name)
  if (name !== 'autopilot-stack') return steps

  // Stack inherits Full. Each exception names the step it supersedes.
  const inherited = entries('autopilot-full')
  for (const step of steps) {
    const target = Number(step.match(/step (\d+)/)?.[1])
    if (!inherited[target - 1]) throw Error('Unknown Autopilot-stack override')
    inherited[target - 1] = step
  }
  return inherited
}

let parent = 0, child = 0
const plan = entries(name).map(line => {
  const nested = line.startsWith(' ')
  if (!nested) {
    parent++
    child = 0
  }
  if (nested) child++
  const id = nested ? parent + '.' + child : parent
  const text = line.trim()
  const label = name === 'opening-a-pr' ? text : text.match(/^\*\*(.*?)\*\*/)?.[1]
    ?? text.split(/(?<=\.) | using (?:Cursor's|your configured) | \(/)[0]
  return { step: id + '. ' + label.replaceAll('**', ''), status: 'pending' }
})
console.log(format ? JSON.stringify({ plan }) : plan.map(item => '[pending] ' + item.step).join('\n'))
