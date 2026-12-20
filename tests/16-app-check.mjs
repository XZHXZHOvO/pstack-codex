// 回环端点写对话，真实 App Server 保管历史、转发提问并返回部分选择。
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { dirname } from 'node:path'

export async function probeWorkflow({ request, nextMessage, answer, cwd, samples, skills, script }) {
  const { name, path } = skills.find(s => s.name.endsWith(':automate-me'))
  const model = 'gpt-5.4'
  const { thread, sandbox } = await request(160, 'thread/start', {
    cwd, modelProvider: 'local_probe', model, ephemeral: true, sandbox: 'read-only', approvalPolicy: 'never'
  })
  assert.equal(thread.modelProvider, 'local_probe')
  assert.equal(sandbox.type, 'readOnly')
  const threadId = thread.id
  const question = (id, header, text, first, second) => ({
    id, header, question: text, options: [first, second].map(([label, description]) => ({ label, description }))
  })
  const questions = [
    question('tests', 'Tests', 'When should I run tests?',
      ['Each step (Recommended)', 'Find regressions early.'], ['At the end', 'Run the full suite once.']),
    question('format', 'Tradeoffs', 'How should I show tradeoffs?',
      ['Table (Recommended)', 'Compare several choices.'], ['Prose', 'Explain the decision in a paragraph.'])
  ]
  const partial = { answers: { tests: { answers: ['At the end'] } } }
  let requests = 0
  async function turn(id, mode, input, items) {
    script(items)
    const { turn } = await request(id, 'turn/start', { threadId, input,
      collaborationMode: { mode, settings: { model, reasoning_effort: null, developer_instructions: null } }
    })
    for (;;) {
      const msg = await nextMessage()
      if (msg.method === 'error') throw Error(JSON.stringify(msg.params))
      if (msg.params?.threadId !== threadId) continue
      if (msg.method === 'item/tool/requestUserInput') {
        assert.equal(mode, 'plan')
        assert.equal(msg.params.turnId, turn.id)
        assert.deepEqual(msg.params.questions.map(({ id, header, question, options }) =>
          ({ id, header, question, options })), questions)
        requests++
        answer(msg.id, partial)
      }
      if (msg.method === 'turn/completed' && msg.params.turn.id === turn.id) {
        assert.equal(msg.params.turn.status, 'completed')
        return samples.at(-1).input
      }
    }
  }
  const text = text => ({ type: 'text', text })
  const call = (name, args) => ({ type: 'function_call', id: 'fc_' + name, call_id: name, name,
    arguments: JSON.stringify(args) })
  const pending = 'Which areas should the skill cover? Name as many as you like.'
  const initial = await turn(161, 'default', [text('$' + name + ' Plan my skill.'), { type: 'skill', name, path }], [
    call('exec_command', {
      cmd: "sed -n '/^## User questions$/,/^## /p' ../../docs/harness/codex.md", workdir: dirname(path), login: false
    }),
    { type: 'message', role: 'assistant', id: 'ask', content: [{ type: 'output_text', text: pending }] }
  ])
  assert.match(initial.at(-1).output, /## User questions[\s\S]*AskQuestion[\s\S]*request_user_input/)
  assert.match(initial.at(-1).output, /worker\.md.*never prompt the user/)
  assert.match(initial.at(-1).output, /multiple selections[\s\S]*pending/)
  const group = samples[0].tools.find(t => t.name === 'message_user')
  const ask = (group?.tools ?? samples[0].tools).find(t => t.name === 'request_user_input')
  assert.match(ask.description, /only available in Plan mode/)
  assert.equal(requests, 0)
  const choice = 'Tests and tradeoffs for ' + randomUUID()
  const structured = call(ask.name, { questions })
  if (group) structured.namespace = group.name
  const answered = await turn(162, 'plan', [text(choice)], [structured])
  assert.equal(requests, 1)
  assert.deepEqual(JSON.parse(answered.at(-1).output), partial)
  const followup = 'Use prose for tradeoffs. Test after each step instead.'
  const history = await turn(163, 'default', [text(followup)], [])
  const has = (role, text) => history.some(m => m.role === role && m.content.some(c => c.text === text))
  assert.ok(has('assistant', pending) && has('user', choice) && has('user', followup))
  const original = history.find(m => m.type === 'function_call' && m.call_id === ask.name)
  assert.deepEqual(JSON.parse(original.arguments).questions, questions)
  const result = history.find(m => m.type === 'function_call_output' && m.call_id === ask.name)
  assert.deepEqual(JSON.parse(result.output), partial)
  console.log('16 Default text → Plan', structured.namespace ?? 'direct', '→ one of two answered → text correction retained')
}
