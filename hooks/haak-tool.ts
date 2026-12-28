// The hooks on every tool call: permission while working on, the log book, one line for more per request, and the tip for searching a chat.
import type { On } from 'claude-code'
import { lees } from './aanuit'
import { EERST_LEZEN, padMerk, padSleutel } from './beeld'
import { alleenBeeld, beeldGeteld, beeldTerug, tekstGelezen } from './beeldwerk'
import { geef, los } from './beginkort'
import { sporen, stappen } from './beurt'
import { beeldLog, logRegel } from './dagboek'
import { doorLog, doorTot } from './doorduw'
import { leestAlleen, onschuldig } from './doorwerk'
import { ketenBron, ketenLog } from './ketenlog'
import { leesKaartUit } from './keuzes'
import { draadNaam, invoerMaat, promptRegel, soort as logSoort, toolRegel } from './logboek'
import { meldVeilig } from './map'
import { hulpModel, modelStaat } from './model'
import { isNodeWeg } from './node'
import { magHier } from './open'
import { ovNorm, overnameMeld, overnameStaat } from './overname'
import { totStop } from './rij'
import { SAMEN_ZIN, samen } from './samen'
import { t as tr } from './taal'
import { BEWAARD, bewaard, keekTerug } from './uitvoer'
import { telSchade } from './zelfuit'

export const haakToolToestemming = (on: On): void => {
  // A chat keeps the tools it began with, also after compacting or a resume: one that began before this has the rarely used ones in every request.
  // Sending a shorter list costs the whole cache once, so that waits for a moment when the cache is cold or the chat was just compacted.
  // Doorwerken: a call that only reads runs where the engine would ask the person.
  on('tool.check', async ($, e, next) => totStop(next.signal, async () => {
    const r = await next(e)
    if (r.decision !== 'ask' || !onschuldig(e.tool, e.input) || (await doorTot($)) === 0) return r
    void logRegel($, { k: 'toegestaan', tool: logSoort(e.tool) })
    await doorLog($, { k: 'toegestaan', tool: e.tool, ...(typeof (e.input as { command?: unknown })?.command === 'string' ? { opdracht: ((e.input as { command: string }).command).slice(0, 200) } : {}) }).catch(() => undefined)

    return { ...r, decision: 'allow', reason: tr('tokensaver.ai doorwerken: deze opdracht leest alleen', 'tokensaver.ai keep working: this command only reads') }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.check', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakToolLogboek = (on: On): void => {
  // Every tool call. The first of the tool.call hooks, so the outermost: the log book sees what the others made of the result.
  on('tool.call', async ($, e, next) => totStop(next.signal, async () => {
    const begon = await $.clock.now().catch(() => -1)
    // a chat being taken over: each of its files the AI names in a call counts once
    if (overnameStaat.overname && !overnameStaat.overname.klaar) {
      const invoer = ovNorm(JSON.stringify(e))
      for (const p of overnameStaat.overname.paden) {
        if (overnameStaat.overnameGezien.has(p) || !invoer.includes(p)) continue
        overnameStaat.overnameGezien.add(p)
        overnameStaat.overname.gelezen = overnameStaat.overnameGezien.size
        overnameMeld($)
      }
    }
    const uitkomst = await (async () => {
      // any tool that names a kept output (a read, the map, a search in it): the AI needed something of what was left out
      if (bewaard.size > 0)
        try {
          for (const m of JSON.stringify(e).matchAll(BEWAARD)) await keekTerug($, m[1] as string)
        } catch {
          // counting never stands in the way of the tool
        }
      const doel = (e as unknown as { file_path?: unknown }).file_path
      if (typeof doel === 'string') {
        const k = padSleutel(doel)
        const isWijziging = e.tool === 'Edit' || e.tool === 'Write' || e.tool === 'NotebookEdit'
        if (isWijziging && !alleenBeeld.has(k)) tekstGelezen.add(k)
        const deel = e as unknown as { offset?: unknown; limit?: unknown }
        // a whole Read of a solution (or of the keten text file) by the loop that made the chain read takes back what it counted
        if (e.tool === 'Read' && deel.offset === undefined && deel.limit === undefined) {
          const draad = draadNaam(e.agentId)
          const hits = ketenBron.filter(b => b.draad === draad && (b.isMap ? k.startsWith(`${b.pad}/`) : k === b.pad))
          const sleutels = [...new Set(hits.map(b => b.sleutel))]
          let terug = 0
          for (const s of sleutels) {
            if (beeldGeteld.has(s)) terug++
            await beeldTerug($, s)
          }
          const blijft = ketenBron.filter(b => !sleutels.includes(b.sleutel))
          ketenBron.length = 0
          ketenBron.push(...blijft)
          if (terug > 0) void ketenLog($, { k: 'terug', delen: terug })
        }
        if (alleenBeeld.has(k) && e.tool === 'Read' && deel.offset === undefined && deel.limit === undefined) {
          alleenBeeld.delete(k) // read whole as text after all: that image saved less or nothing
          await beeldTerug($, k)
          tekstGelezen.add(k)
          void beeldLog($, { k: 'terug', ...padMerk(doel), hulp: e.agentId !== undefined })
          await telSchade($, 'beeld', 0, 1).catch(() => undefined)
        } else if (alleenBeeld.has(k) && e.tool === 'Read') {
          // exact lines read after an image (offset or limit) are how the image is meant to be used: the saving stands
          alleenBeeld.delete(k)
          tekstGelezen.add(k)
        } else if (alleenBeeld.has(k) && isWijziging) {
          void beeldLog($, { k: 'rem', ...padMerk(doel), tool: e.tool, hulp: e.agentId !== undefined })
          void logRegel($, promptRegel(e.agentId, 'eerst-lezen', EERST_LEZEN(doel).length))

          return { deny: EERST_LEZEN(doel) }
        }
      }
      const ran = await next(e)
      if (!los.size || !e.tool.startsWith('mcp__') || ran.deny !== undefined) return ran
      const uit = await geef($, e.agentId ?? '', v => e.tool.startsWith(v))

      return uit.length ? { ...ran, context: [...(ran.context ?? []), ...uit] } : ran
    })()
    // the log book: the size of the input and of what the model reads of it. Nothing here throws, so the tool never runs twice.
    try {
      const klaar = begon >= 0 ? await $.clock.now() : -1
      await logRegel($, toolRegel({ draad: draadNaam(e.agentId), tool: e.tool, ms: klaar >= 0 ? klaar - begon : -1, invoer: invoerMaat(e), ran: uitkomst }))
    } catch {
      // the log book never stands in the way of the tool
    }

    return uitkomst
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakMeerPerVerzoek = (on: On): void => {
  // More per request (samen.ts): after a row of requests with one reading command each, one line to take the next reads together.
  for (const tool of ['Bash', 'PowerShell'] as const)
    on('tool.call', { tool }, async ($, e, next) => totStop(next.signal, async () => {
      const ran = await next(e)
      try {
        const wie = e.agentId ?? ''
        const { s, zeg } = samen(sporen.get(wie), stappen.get(wie) ?? 0, leestAlleen(e.command))
        sporen.set(wie, s)
        if (!zeg || ran.deny !== undefined || (await lees($))) return ran
        await beeldLog($, { k: 'samen', wie: wie ? 'hulp' : 'hoofd', model: (wie ? hulpModel.get(wie) : modelStaat.hoofdModelNu) ?? '' })
        void logRegel($, promptRegel(e.agentId, 'samen', SAMEN_ZIN.length))

        return { ...ran, context: [...(ran.context ?? []), SAMEN_ZIN] }
      } catch {
        return ran
      }
    })).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
      return next(e)
    })
}

export const haakChatTip = (on: On): void => {
  // A search (Grep) in an earlier chat, a .jsonl under .claude/projects: once per chat and per subagent, how the map reads it for
  // less. Here and not in kaart-hook.mjs: that hook started node for every search, about 90 ms each, for a tip that rarely comes.
  const chatTip = new Set<string>()
  on('tool.call', { tool: 'Grep' }, async ($, e, next) => totStop(next.signal, async () => {
    const ran = await next(e)
    try {
      const wie = e.agentId ?? ''
      const p = e.path
      if (ran.deny !== undefined || chatTip.has(wie) || typeof p !== 'string' || /^[\\/]{2}/.test(p) || !/\.jsonl$/i.test(p)) return ran
      if (await isNodeWeg($)) return ran // the tip names node: without node it is left out
      const vol = /^(?:[a-z]:)?[\\/]/i.test(p) ? p : `${(await $.session.cwd()).replace(/[\\/]+$/, '')}/${p}`
      if (!/[\\/]\.claude[\\/]projects[\\/]/i.test(vol) || (await lees($)) || (await leesKaartUit($)) || !(await magHier($, 'kaart'))) return ran
      if ((await $.fs.stat(vol)).kind !== 'file') return ran
      chatTip.add(wie)
      const kaart = `${$.plugin.root.replaceAll('\\', '/')}/skills/kaart/scripts/kaart.mjs`
      const tipZin = `Long file. Next time cheaper: node "${kaart}" <file> (map), then <file> 3,5 (those parts) or <file> find <word,word>; several calls in one command.`
      void logRegel($, promptRegel(e.agentId, 'tip-chat', tipZin.length))

      return { ...ran, context: [...(ran.context ?? []), tipZin] }
    } catch (x) {
      meldVeilig($, 'fout', 'chat-tip', String((x as Error)?.name || 'stil'), String((x as Error)?.message ?? ''))
      return ran
    }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
