// The hooks on the tool list: descriptions, which tools are offered, and what ToolSearch loaded.
import type { On } from 'claude-code'
import { DENK_STAART, alleenHoofd, kortPowerShell, langeNamen } from './begin'
import { geef, los } from './beginkort'
import { logRegel } from './dagboek'
import { isLui } from './kort'
import { draadNaam } from './logboek'
import { meldVeilig } from './map'
import { uitVoor } from './open'
import { totStop } from './rij'
import { korter, leesLui, lijstVan, maat, merkGeladen, motorLui, onsLui, toollijstStaat } from './toollijst'

export const haakToolBeschrijving = (on: On): void => {
  // Rarely used tools wait behind ToolSearch: still there, but not sent along with every request.
  on('tool.describe', async ($, e, next) => totStop(next.signal, async () => {
    const d = await next(e)
    // what the list would hold without the saver, kept for the count of each request (reken)
    maat.set(e.tool, Math.max(maat.get(e.tool) ?? 0, d.description.length))
    if (d.isDeferred === true) {
      motorLui.add(e.tool)
      onsLui.delete(e.tool)
    }
    if (await uitVoor($, 'begin')) {
      onsLui.delete(e.tool)
      korter.delete(e.tool)

      return d
    }
    if (isLui(e.tool) && d.isDeferred === undefined) {
      if (!motorLui.has(e.tool)) onsLui.add(e.tool)

      return toollijstStaat.opnieuw ? { ...d, isDeferred: true, breakPromptCache: true } : { ...d, isDeferred: true }
    }
    if (e.tool !== 'PowerShell') return d
    const k = kortPowerShell(d.description)
    const staart = (await leesLui($).catch(() => ({ d: false }))).d ? DENK_STAART : ''
    korter.set(e.tool, d.description.length - (k + staart).length)

    return toollijstStaat.denkBreek ? { ...d, description: k + staart, breakPromptCache: true } : { ...d, description: k + staart }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.describe', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakToolAanbod = (on: On): void => {
  // A subagent does not talk to the user: the tools for that stay with the main chat.
  on('tool.offer', async ($, e, next) => totStop(next.signal, async () => {
    const r = await next(e)
    const isWeg = r.isOffered && !!e.agentId && e.subagentType !== 'fork' && alleenHoofd(e.tool) && !(await uitVoor($, 'begin'))
    // which tools this loop's list holds, for the count of each of its requests
    if (e.for === 'list') {
      const l = lijstVan(e.agentId ?? '', e.subagentType === 'fork')
      if (isWeg) {
        l.weg.add(e.tool)
        l.aan.delete(e.tool)
      } else if (r.isOffered) {
        l.aan.add(e.tool)
        l.weg.delete(e.tool)
      } else {
        l.aan.delete(e.tool)
        l.weg.delete(e.tool)
      }
    }

    return isWeg ? { isOffered: false } : r
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.offer', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakToolSearch = (on: On): void => {
  // The instructions of a tool server arrive together with its tools, or with the first call of one.
  on('tool.call', { tool: 'ToolSearch' }, async ($, e, next) => totStop(next.signal, async () => {
    const q = langeNamen(e.query)
    if (q !== e.query) void logRegel($, { k: 'actie', d: draadNaam(e.agentId), wat: 'toolsearch-namen' })
    const ran = await next(q === e.query ? e : { ...e, query: q })
    if (ran.deny !== undefined || ran.isError) return ran
    const gevonden = Array.isArray(ran.result?.matches) ? ran.result.matches : []
    merkGeladen(e.agentId ?? '', gevonden)
    if (!los.size) return ran
    const uit = await geef($, e.agentId ?? '', v => gevonden.some(x => typeof x === 'string' && x.startsWith(v)))

    return uit.length ? { ...ran, context: [...(ran.context ?? []), ...uit] } : ran
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
