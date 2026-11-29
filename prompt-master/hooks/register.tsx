import type { EngineInterface, Register } from 'claude-code'

const SYSTEM = `You are Prompt Master. Rewrite the user's rough draft into a clear, specific, well-structured prompt for an AI assistant.
Keep the user's intent, facts, language and voice. Do not invent requirements or details. State the goal, the context given, constraints and the desired output format when the draft implies them.
Return ONLY the rewritten prompt: no preamble, no quotes, no commentary.`

let isBusy = false

// typed: text from `/mnau <thoughts>`; otherwise the draft in the prompt box.
async function rewrite($: EngineInterface, typed?: string): Promise<string | undefined> {
  if (isBusy) return
  const text = typed ?? (await $.prompt.read()).text
  if (!text.trim()) {
    $.ui.toast('Type your thoughts first, then tap Prompt master.')
    return
  }
  isBusy = true
  $.ui.toast('Prompt master is rewriting…')
  try {
    const r = await $.model.complete({
      model: 'sonnet',
      system: SYSTEM,
      prompt: `Draft to rewrite:\n<<<\n${text}\n>>>`,
      maxTokens: 2048,
      timeoutMs: 60000,
    })
    if (!r.isAnswered || !r.text.trim()) {
      $.ui.toast(`Rewrite failed (${r.isAnswered ? 'empty reply' : r.reason}). Draft unchanged.`)
      return
    }
    // Re-check so text typed while the model ran isn't overwritten.
    const now = await $.prompt.read()
    if (now.text !== (typed === undefined ? text : '')) {
      if (typed === undefined) $.ui.toast('Draft changed while rewriting. Tap again.')
      return typed === undefined ? undefined : r.text.trim()
    }
    const { isFilled } = await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
    $.ui.toast(isFilled ? 'Prompt rewritten. Review it, then send.' : 'Could not update the prompt box.')
    return r.text.trim()
  } finally {
    isBusy = false
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mnau',
      description: 'Rewrite your thoughts into a better prompt and put it in the prompt box',
    })
    return next(e)
  })

  on('command.run', { command: 'mnau' }, async ($, e) => {
    if (!e.args.trim()) {
      const surfaces = (await $.session.surfaces()).join(', ') || 'none'
      return { text: `Usage: /mnau <your thoughts>. Surfaces this session draws on: ${surfaces}.` }
    }
    const better = await rewrite($, e.args)
    return {
      text: better
        ? `Rewritten (also placed in your prompt box if the app allows):\n\n${better}`
        : 'Prompt master could not rewrite that. Try again.',
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.props.hasSurvey || e.props.isWorking) return next(e)
    const { Button } = $.ui.resolve(e)
    return <Button key="prompt-master" label="✨ Prompt master" onPress={() => rewrite($)} />
  })
}
