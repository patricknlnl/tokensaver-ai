// The hooks on subagents: the model and thinking level they start on, and their report.
import type { On } from 'claude-code'
import { lees } from './aanuit'
import { verslag } from './beeldwerk'
import { wachtTijd } from './begin'
import { logRegel, reden } from './dagboek'
import { trap } from './geld'
import { ketenHulp, ketenLog, ketenSom, ketenlogStaat } from './ketenlog'
import { leesBesteedUit, leesGrens, leesKeten } from './keuzes'
import { draadNaam, soort as logSoort } from './logboek'
import { meldVeilig } from './map'
import { verlaagd, vrij, zelfLager } from './model'
import { totStop } from './rij'
import { waarde } from './tabel'

export const haakHulpagent = (on: On): void => {
  // Agents of one kind started together: the first writes the cache, the others follow a few seconds later and read it.
  const starts = new Map<string, { eerste: number; laatst: number }>()
  on('agent.report', async ($, e, next) => totStop(next.signal, async () => {
    const r = await next(e)
    const tekst = await verslag($, e, r).catch(() => null)

    return tekst === null ? r : { ...r, text: tekst }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'agent.report', next.error.kind, next.error.message ?? '')
    return next(e)
  })
  on('agent.spawn', async ($, e, next) => totStop(next.signal, async () => {
    let wacht = 0 // ms this start waited, so that the first of its kind could write the cache
    const gestart = await (async () => {
      if (e.fork || e.subagentType === 'fork' || e.isTeammate) {
        const r = await next(e)
        if (r.agentId) vrij.add(r.agentId)

        return r
      }
      if (e.resume || (await lees($))) return next(e)
      // Asked on a dearer model than the limit: it runs on the limit. A model the list does not know is left alone.
      const grens = e.isTeammate ? '' : await leesGrens($)
      const gevraagd = e.model ?? e.parentModel
      const lager = grens !== '' && trap(gevraagd) > trap(grens)
      const model = lager ? grens : gevraagd
      // The short names 'opus' and 'sonnet' go out as the full name from the table (VOLLE_NAAM), so the subagent runs on the
      // newest model of that family even while Claude Code's own short name still points at the one before it.
      const vol = (m: string): string => (m === 'opus' || m === 'sonnet' ? waarde<string>('VOLLE_NAAM', m) || m : m)
      const ms = wachtTijd(starts, `${e.subagentType}|${model}|${e.workflow ? 'w' : ''}`, await $.clock.now())
      wacht = Math.max(0, Math.round(ms))
      if (ms > 0) await $.clock.sleep(ms, { signal: next.signal })
      if (!lager) {
        const r = await next(typeof e.model === 'string' && vol(e.model) !== e.model ? { ...e, model: vol(e.model) } : e)
        // the AI itself asked a cheaper model than the main chat's while handing work off is on: an estimate in the day book.
        // Not while the chain is on: then the cheap model is the chain's doing, and that is never a gain of the plugin.
        if (r.agentId && e.model && e.parentModel && trap(e.model) > 0 && trap(e.model) < trap(e.parentModel) && (await leesBesteedUit($)) !== '' && !(await leesKeten($)))
          zelfLager.set(r.agentId, e.parentModel)

        return r
      }
      const r = await next({ ...e, model: vol(grens) })
      if (r.agentId) verlaagd.set(r.agentId, gevraagd)
      reden(`hulpmodel ${trap(gevraagd)}>${trap(grens)}`, 0)

      return r
    })()
    // the log book: every subagent that starts, from which loop, of which kind, on which model. Nothing here throws.
    try {
      if (gestart.agentId)
        await logRegel($, {
          k: 'hulpagent',
          d: draadNaam(gestart.agentId),
          van: draadNaam(e.parentAgentId),
          type: logSoort(e.subagentType),
          gevraagd: e.model ? logSoort(e.model) : '',
          hoofd: logSoort(e.parentModel),
          m: logSoort(gestart.model),
          brief: typeof e.prompt === 'string' ? e.prompt.length : 0,
          ...(verlaagd.has(gestart.agentId) ? { lager: 1 } : {}),
          ...(e.fork || e.subagentType === 'fork' ? { vork: 1 } : {}),
          ...(e.resume ? { hervat: 1 } : {}),
          ...(e.isTeammate ? { team: 1 } : {}),
          ...(e.workflow ? { workflow: 1 } : {}),
          ...(e.background ? { achtergrond: 1 } : {}),
          ...(wacht > 0 ? { wacht } : {}),
        })
    } catch {
      // the log book never stands in the way of the subagent
    }
    try {
      // the chain's own log, while the chain is on: which subagents it started, on which model
      if (gestart.agentId && (await leesKeten($))) {
        ketenHulp.set(gestart.agentId, ketenlogStaat.ketenBeurtNr)
        ketenSom.delete(gestart.agentId)
        ketenlogStaat.ketenBeurt.hulp++
        void ketenLog($, {
          k: 'hulp',
          b: ketenlogStaat.ketenBeurtNr,
          d: draadNaam(gestart.agentId),
          m: logSoort(gestart.model),
          gevraagd: e.model ? logSoort(e.model) : '',
          type: logSoort(e.subagentType),
          brief: typeof e.prompt === 'string' ? e.prompt.length : 0,
          ...(e.background ? { achtergrond: 1 } : {}),
        })
      }
    } catch {
      // the chain's log never stands in the way of the subagent
    }

    return gestart
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'agent.spawn', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
