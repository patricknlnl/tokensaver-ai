// The hooks on the search tool of the kept conversation, and the lessons beside a failed command.
import type { On } from 'claude-code'
import { logRegel } from './dagboek'
import { gesprekMap, leesKort } from './gesprek'
import { leesLesAan, leesLessenBestand, lesGezien } from './lesboek'
import { pastLessen } from './lessen'
import { chatId, meldVeilig } from './map'
import { totStop } from './rij'
import { ZOEK_TOOL, zoekTekst as zoekGesprek } from './terugzoek'

export const haakZoekMag = (on: On): void => {
  // It only reads the file this plugin keeps of this chat, so the engine's own question is skipped: a refusal at that moment leaves
  // Claude without what the short summary left out. A rule or a hook of the person's own (allow, ask or deny) still decides.
  on('tool.check', { tool: ZOEK_TOOL }, async ($, e, next) => totStop(next.signal, async () => {
    const v = await next(e)

    return v.decision === 'ask' && v.rule === undefined && v.hook === undefined && v.plugin === undefined ? { decision: 'allow' as const } : v
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.check', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakLessenBijFout = (on: On): void => {
  // lessen (see above): a failed Bash or PowerShell result brings the faults whose words stand in it, each once per chat, beside the result.
  for (const tool of ['Bash', 'PowerShell']) {
    on('tool.call', { tool }, async ($, e, next) => totStop(next.signal, async () => {
      const ran = await next(e)
      try {
        const w = ran as { deny?: string; isError?: boolean; text?: string; context?: readonly string[] }
        if (w.deny !== undefined || !w.isError) return ran
        if (!(await leesKort($)) || !(await leesLesAan($))) return ran
        const l = await leesLessenBestand($)
        const chat = await chatId($)
        const gezien = lesGezien.get(chat) ?? new Set<string>()
        const cmd = String((e as { command?: unknown }).command ?? '')
        const vond = pastLessen([...l.voor, ...l.proj], `${cmd}\n${w.text ?? ''}`, gezien)
        if (vond.length === 0) return ran
        for (const x of vond) gezien.add(x.id)
        lesGezien.set(chat, gezien)

        return { ...ran, context: [...(w.context ?? []), ...vond.map(x => `[lesson ${x.id}: ${x.tekst}]`)] } as never
      } catch (f) {
        meldVeilig($, 'fout', 'tool.call', 'lessen', f instanceof Error ? f.message : String(f))

        return ran
      }
    })).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
      return next(e)
    })
  }
}

export const haakZoek = (on: On): void => {
  on('tool.run', { tool: ZOEK_TOOL }, async ($, e, next) => totStop(next.signal, async () => {
    meldVeilig($, 'actie', 'tool', 'search_earlier')
    const i = e as unknown as { query?: unknown; chat?: unknown }
    if (typeof i.query !== 'string' || i.query.trim() === '') return { deny: 'query is missing' }
    const eigenChat = await chatId($)
    const chat = typeof i.chat === 'string' && /^[\w-]{1,40}$/.test(i.chat) ? i.chat : eigenChat
    const m = await gesprekMap($)
    const heel = await $.fs.read(`${m}/${eigenChat}.txt`).catch(() => $.fs.read(`${m}/${chat}.txt`).catch(() => ''))
    if (heel === '') {
      await logRegel($, { k: 'kortsamen', wat: 'geen bestand' })

      return { result: 'No earlier conversation is kept for this chat: it was not summarized yet, or the file is gone. What you see is all there is.' } as never
    }
    const uit = zoekGesprek(heel, i.query)
    await logRegel($, { k: 'kortsamen', wat: 'gezocht', tekens: heel.length, uit: uit.length, gevonden: uit.startsWith('[piece') ? 1 : 0 })

    return { result: uit } as never
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
