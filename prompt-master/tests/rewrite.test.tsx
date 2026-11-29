import { expect, test } from 'claude-code/testing'

const BAND = { plugin: 'prompt-master', surface: 'mobile', component: 'AbovePrompt' } as const
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false } as never

test('the button replaces the draft with the rewrite', async ($, on) => {
  const filled: string[] = []
  let sent = ''
  on('prompt.read', () => ({ value: { text: 'fix my app its slow', cursor: 0 } }))
  on('model.complete', (_, e) => {
    sent = e.prompt
    return { value: { isAnswered: true, text: ' Profile my app and fix what makes it slow. ', usage: {} } } as never
  })
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  const ui = await $.ui.mount({ ...BAND, props: PROPS })
  await ui.press({ key: 'prompt-master' })

  expect(sent).toContain('fix my app its slow')
  expect(filled).toEqual(['Profile my app and fix what makes it slow.'])
  await ui.unmount()
})

test('an empty draft calls no model', async ($, on) => {
  let calls = 0
  on('prompt.read', () => ({ value: { text: '  ', cursor: 0 } }))
  on('model.complete', () => {
    calls += 1
    return { value: { isAnswered: false, reason: 'empty-reply', usage: {} } } as never
  })

  const ui = await $.ui.mount({ ...BAND, props: PROPS })
  await ui.press({ key: 'prompt-master' })

  expect(calls).toBe(0)
  await ui.unmount()
})

test('/mnau <thoughts> returns the rewrite', async ($, on) => {
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('model.complete', () => ({ value: { isAnswered: true, text: 'Better prompt.', usage: {} } }) as never)
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))

  const r = await $.command.run({ command: 'mnau', args: 'rough idea' } as never)
  expect(r.text).toContain('Better prompt.')
})
