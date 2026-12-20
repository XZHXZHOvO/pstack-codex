// 回环端点写对话，真实 App Server 保管历史、转发提问并返回部分选择。
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

export async function probeWorkflow({ request, nextMessage, answer, cwd, samples, skills, script, readResult, verifyRead }) {
  const { name, path } = skills.find(s => s.name.endsWith(':automate-me'))
  const workdir = dirname(path)
  const model = 'gpt-5.4'
  const { thread, sandbox } = await request(160, 'thread/start', {
    cwd, modelProvider: 'local_probe', model, ephemeral: true, sandbox: 'read-only', approvalPolicy: 'never'
  })
  assert.equal(thread.modelProvider, 'local_probe')
  assert.equal(thread.ephemeral, true)
  assert.equal(sandbox.type, 'readOnly')
  assert.equal(sandbox.networkAccess, false)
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
  const call = (name, args, id = name) => ({ type: 'function_call', id: 'fc_' + id, call_id: id, name,
    arguments: JSON.stringify(args) })
  const read = (id, file) => {
    const target = resolve(workdir, file)
    assert.equal(realpathSync(target), target)
    const command = call('exec_command', { cmd: 'cat ' + file, workdir, login: false }, id)
    function verify() {
      const body = readResult(samples[0], samples[1], command, file)
      verifyRead(workdir, 'automate-me', file, body)
      return body
    }
    return { command, verify }
  }
  const guide = '../../docs/harness/16-questions.md'
  const questionRules = read('questions', guide)
  const pending = 'Which areas should the skill cover? Name as many as you like.'
  await turn(161, 'default', [text('$' + name + ' Plan my skill.'), { type: 'skill', name, path }], [
    questionRules.command,
    { type: 'message', role: 'assistant', id: 'ask', content: [{ type: 'output_text', text: pending }] }
  ])
  const body = questionRules.verify()
  assert.match(body, /^## User questions$[\s\S]*AskQuestion[\s\S]*request_user_input/m)
  assert.match(body, /worker\.md.*never prompt the user/)
  assert.match(body, /multiple selections[\s\S]*pending/)
  // 从工具回传中取链接，先核对相对路径和已安装的目标，再构造读取命令。
  const link = body.match(/\[worker\.md\]\(([^()\n]+)\)/)?.[1]
  assert.equal(link, '../../skills/poteto-mode/worker.md')
  const workerPath = join(dirname(guide), link)
  const mode = skills.find(s => s.name.endsWith(':poteto-mode'))
  assert.equal(resolve(workdir, workerPath), join(dirname(mode.path), 'worker.md'))
  const worker = read('worker', workerPath)
  const group = samples[0].tools.find(t => t.name === 'message_user')
  const ask = (group?.tools ?? samples[0].tools).find(t => t.name === 'request_user_input')
  assert.match(ask.description, /only available in Plan mode/)
  assert.equal(requests, 0)
  const choice = 'Tests and tradeoffs for ' + randomUUID()
  const structured = call(ask.name, { questions })
  if (group) structured.namespace = group.name
  const answered = await turn(162, 'plan', [text(choice)], [worker.command, structured])
  assert.match(worker.verify(), /Never call a tool that shows a person a question\./)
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
