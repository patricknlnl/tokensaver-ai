// The hooks on a turn: its start, every answered request, and its end.
import type { On } from 'claude-code'
import { lees } from './aanuit'
import { bewaarLimieten, ijkAbo, leesBron, meldAbo, spaarBron } from './abonnement'
import { perVerzoekBij } from './achteraf'
import { bewaarSpaar } from './afschrijf'
import { cijfers, leesTelstand, ververs } from './balk'
import { beurtBegin, beurtStaat, stappen } from './beurt'
import { bewaarLog, bewaarRedenen, logRegel, reden } from './dagboek'
import { planDuw, stopDuw } from './doorduw'
import { kosten } from './geld'
import { vandaag } from './getallen'
import { telOp } from './instel'
import { logInstelling } from './instellog'
import { bewaarKas, kasRij } from './kasboek'
import { ketenBeurtLeeg, ketenHulp, ketenLog, ketenOpen, ketenSom, ketenTel, ketenlogStaat } from './ketenlog'
import { DENK, leesDenk } from './keuzes'
import { beurtRegel, deelErbij, draadNaam, r6, soort as logSoort, verzoekRegel } from './logboek'
import type { Deel as LogDeel } from './logboek'
import { meldVeilig, telFout } from './map'
import { meldStuur } from './melding'
import { hulpModel, modelStaat, vrij, zieDenk } from './model'
import { warmZin } from './moment'
import { kijkVersie } from './nieuw'
import { overnameMeld, overnameStaat } from './overname'
import { winstNu } from './pauze'
import { reken } from './reken'
import { totStop } from './rij'
import { GESCHAT, boekSpaar, denkGeschat } from './spaar'
import { spaarboekStaat } from './spaarboek'
import { loopStappen, stand as loopStand } from './stappen'
import { leesLui, misschien, misschienDenk, zetLui } from './toollijst'
import { bewaarBoek, verbruikStaat } from './verbruik'
import { gered, gezien } from './warm'
import { planPauze, planWarm, stopPauze, stopWarm, warmhoudStaat } from './warmhoud'
import { kijkVanzelf, weekMelding } from './weekblik'
import { bewaarSchade } from './zelfuit'

const KAS_WACHT_MS = 5000 // under the 10 s the engine gives a hook

export const haakBeurtStap = (on: On): void => {
  // Every answered request, of the main chat and of subagents: the dollars are counted from what the API reports.
  on('turn.step', async function* ($, e, next) {
    stappen.set(e.agentId ?? '', (stappen.get(e.agentId ?? '') ?? 0) + 1)
    if (e.agentId === undefined) zieDenk($, e.effort)
    // A subagent's request that asks for more thinking than the limit goes out at the limit. A number, no level, the main chat, a fork: left alone.
    const g = e.agentId !== undefined && !vrij.has(e.agentId) && typeof e.effort === 'string' && !(await lees($).catch(() => true)) ? await leesDenk($) : ''
    const lager = g !== '' && (DENK[e.effort as string] ?? 0) > (DENK[g] ?? 9)
    if (lager) reden('hulpdenken', 0)
    const gestuurd: unknown = lager ? g : e.effort
    const begon = await $.clock.now().catch(() => -1)
    const verstuurd = e.agentId === undefined ? begon : -1
    const r = yield* next(lager ? { ...e, effort: g as 'low' | 'medium' } : e)
    const klaar = r?.usage && begon >= 0 ? await $.clock.now().catch(() => -1) : -1
    const logVerzoek = { deel: {} as LogDeel, kas: 0 }
    if (r?.usage) await reken($, e.agentId ?? '', r.usage, logVerzoek).catch(telFout($, 'turn.step', 'reken'))
    if (r?.usage && e.agentId === undefined) modelStaat.hoofdModelNu = r.usage.model
    if (r?.usage && e.agentId !== undefined) hulpModel.set(e.agentId, r.usage.model)
    if (r?.usage && e.agentId === undefined && verstuurd >= 0) {
      warmhoudStaat.pauzeGedaan = false // a real request: the next pause may be summarised again
      if (warmhoudStaat.pauzeWacht) {
        const w = warmhoudStaat.pauzeWacht
        warmhoudStaat.pauzeWacht = null
        try {
          const won = winstNu(w, verstuurd)
          if (won > 0) {
            spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, await vandaag($), 'pauze', await spaarBron($), won, 0)
            spaarboekStaat.spaarVuil = true
          }
          await logRegel($, { k: 'pauze', winst: r6(won), binnen: won > 0 ? 0 : 1 })
        } catch (x) {
          // the day book never stands in the way of the answer
          telFout($, 'turn.step', 'pauze')(x)
        }
      }
      if (warmhoudStaat.warmSinds !== null)
        try {
          const vijf = warmhoudStaat.eigen5 && !(warmhoudStaat.laatste?.isUur ?? false)
          const won = gered(r.usage, warmhoudStaat.warmSinds, verstuurd, vijf)
          if (!vijf) {
            spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, await vandaag($), 'warm', await spaarBron($), won, 0)
            deelErbij(logVerzoek.deel, 'warm', won, 0)
            spaarboekStaat.spaarVuil = true
            // shown at the moment itself, only when the pause was really saved
            if (won > 0) $.ui.log(warmZin(won, warmhoudStaat.warmKost, verstuurd - warmhoudStaat.warmSinds))
          }
        } catch (x) {
          // the day book never stands in the way of the answer
          telFout($, 'turn.step', 'warm')(x)
        }
      warmhoudStaat.warmSinds = null
      warmhoudStaat.warmKost = 0
      warmhoudStaat.laatste = gezien(r.usage, verstuurd, warmhoudStaat.laatste)
    }
    if (r?.usage)
      try {
        verbruikStaat.teller = telOp(verbruikStaat.teller, await vandaag($), e.agentId !== undefined, r.usage, await leesBron($), gestuurd)
        verbruikStaat.tellerVuil = true
        await meldAbo($)
        // sent at low where high or above was asked: an estimate, kept apart from what is counted
        if (lager && g === 'low' && (DENK[e.effort as string] ?? 0) >= 3) {
          spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, await vandaag($), GESCHAT, await spaarBron($), denkGeschat(r.usage), 0)
          deelErbij(logVerzoek.deel, GESCHAT, denkGeschat(r.usage), 0)
          spaarboekStaat.spaarVuil = true
        }
      } catch (x) {
        // counting never stands in the way of the answer
        telFout($, 'turn.step', 'tellen')(x)
      }
    if (r?.usage) ketenTel(e.agentId ?? '', r.usage.output_tokens ?? 0, kosten(r.usage.model, r.usage))
    if (r?.usage) {
      try {
        const u = r.usage
        const n = stappen.get(e.agentId ?? '') ?? 0
        // behind the count of this request (reken) in the same queue: that count fills in deel and kas
        await kasRij.doe(() =>
          logRegel(
            $,
            verzoekRegel({
              draad: draadNaam(e.agentId),
              u,
              usd: kosten(u.model, u),
              ms: klaar >= 0 ? klaar - begon : -1,
              n,
              deel: logVerzoek.deel,
              kas: logVerzoek.kas,
              effort: gestuurd,
              lager,
              stop: r.stopReason,
              tools: r.toolUses?.length,
            }),
          ),
        )
      } catch (x) {
        telFout($, 'turn.step', 'logboek')(x)
      }
    }

    return r
  })
}

export const haakBeurtBegin = (on: On): void => {
  on('turn.start', async ($, e, next) => totStop(next.signal, async () => {
    beurtBegin.set(e.agentId ?? '', stappen.get(e.agentId ?? '') ?? 0)
    if (e.agentId === undefined) {
      void kijkVersie($).catch(() => undefined)
      void perVerzoekBij($).catch(() => undefined) // the look-back, at most once an hour (moetPerVerzoek)
      await logInstelling($).catch(() => undefined) // a setting changed between turns is in the log before the requests it applies to
      beurtStaat.bezig = true
      warmhoudStaat.warmGedaan = 0
      stopWarm()
      stopPauze()
      stopDuw()
    }

    return next(e)
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'turn.start', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakBeurtKlaar = (on: On): void => {
  on('turn.complete', async ($, e, next) => totStop(next.signal, async () => {
    loopStand.stap = 'log'
    loopStand.begin = Date.now()
    // the turn this end belongs to; a main turn's end closes it, a subagent's end does not
    const nr = ketenlogStaat.ketenBeurtNr
    if (!e.agentId) ketenlogStaat.ketenBeurtNr++
    try {
      const b = e.agentId ? null : await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown ?? null, () => null)
      await logRegel($, beurtRegel({ draad: draadNaam(e.agentId), ms: e.durationMs, reden: e.reason, verzoeken: (stappen.get(e.agentId ?? '') ?? 0) - (beurtBegin.get(e.agentId ?? '') ?? 0), b }))
      const hulpBeurt = e.agentId ? ketenHulp.get(e.agentId) : undefined
      if (e.agentId && hulpBeurt !== undefined) {
        const som = ketenSom.get(e.agentId) ?? { n: 0, uit: 0, usd: 0 }
        const ms = Math.round(e.durationMs ?? 0)
        const goed = e.reason === 'answer'
        // done after the turn that started it ended: its numbers stay in its own line, not in the turn running now
        const na = hulpBeurt !== nr
        if (!na) {
          ketenlogStaat.ketenBeurt.hulpVerzoeken += som.n
          ketenlogStaat.ketenBeurt.hulpUit += som.uit
          ketenlogStaat.ketenBeurt.hulpUsd += som.usd
          ketenlogStaat.ketenBeurt.hulpMs += ms
          if (!goed) ketenlogStaat.ketenBeurt.hulpFout++
        }
        ketenSom.delete(e.agentId)
        ketenHulp.delete(e.agentId)
        void ketenLog($, { k: 'hulpklaar', b: hulpBeurt, ...(na ? { na: 1 } : {}), d: draadNaam(e.agentId), ms, reden: logSoort(e.reason, 30), verzoeken: (stappen.get(e.agentId) ?? 0) - (beurtBegin.get(e.agentId) ?? 0), uit: som.uit, usd: r6(som.usd) })
      }
      if (!e.agentId) {
        // one line per turn of the main chat in which the chain did something: what the main model and the writers cost, and what went wrong
        const b = ketenlogStaat.ketenBeurt
        const hoofd = ketenSom.get('') ?? { n: 0, uit: 0, usd: 0 }
        ketenlogStaat.ketenBeurt = ketenBeurtLeeg()
        ketenSom.delete('')
        if (overnameStaat.overname && !overnameStaat.overname.klaar) {
          // the turn of the main chat is over: the bar shows done, then the line goes
          overnameStaat.overname.klaar = true
          overnameMeld($)
          overnameStaat.overnameWis = $.clock.after(8000, () => {
            overnameStaat.overname = null
            overnameStaat.overnameWis = null
            $.ui.status('')
            $.ui.invalidate('ui.render')
          })
        }
        if (b.hulp > 0 || b.gelezen > 0 || b.leesFout > 0)
          void ketenLog($, { k: 'beurt', b: nr, open: ketenOpen(nr), ms: Math.round(e.durationMs ?? 0), reden: logSoort(e.reason, 30), hoofdVerzoeken: hoofd.n, hoofdUit: hoofd.uit, hoofdUsd: r6(hoofd.usd), hulp: b.hulp, hulpVerzoeken: b.hulpVerzoeken, hulpUit: b.hulpUit, hulpUsd: r6(b.hulpUsd), hulpMs: b.hulpMs, hulpFout: b.hulpFout, gelezen: b.gelezen, leesFout: b.leesFout })
      }
    } catch {
      // the log book never stands in the way of the answer
    }
    // each step runs in turn; the loop stops before the next step once the engine has aborted the hook
    const afsluit: Array<[string, () => Promise<unknown>]> = []
    if (!e.agentId) {
      beurtStaat.bezig = false
      afsluit.push(
        // the counts of the requests first, or what follows saves the books without them; at most KAS_WACHT_MS of the hook's own time
        ['kasRij', async () => (kasRij.isBezig() ? Promise.race([kasRij.na(), $.clock.sleep(KAS_WACHT_MS)]) : undefined)],
        ['bewaarKas', async () => bewaarKas($)],
        ['bewaarBoek', () => bewaarBoek($)],
        ['bewaarSpaar', () => bewaarSpaar($)],
        ['bewaarSchade', () => bewaarSchade($)],
        ['kijkVanzelf', () => kijkVanzelf($)],
        ['ijkAbo', () => ijkAbo($)],
        ['bewaarLimieten', () => bewaarLimieten($)],
        ['weekMelding', () => weekMelding($)],
        ['bewaarRedenen', () => bewaarRedenen($)],
        ['zetLui', async () => zetLui($, (await leesLui($)).klaar)],
        ['misschienDenk', () => misschienDenk($)],
        ['misschien', () => misschien($)],
        ['planWarm', () => planWarm($)],
        ['planPauze', () => planPauze($)],
      )
      if (e.reason === 'answer' && !e.isAborted) afsluit.push(['planDuw', () => planDuw($)])
      afsluit.push(['bewaarLog', async () => bewaarLog($)])
    }
    afsluit.push(['ververs', async () => {
      if (!e.agentId && (await ververs($))) $.ui.log(`tokensaver.ai: ${cijfers(await leesTelstand($))}`)
    }])
    const klaar = await loopStappen(afsluit, next.signal, () => Date.now(), (naam, x) => telFout($, 'turn.complete', naam)(x))
    if (!klaar) return next(e)

    void meldStuur($).catch(() => undefined) // at most once an hour (meld.ts)

    return next(e)
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'turn.complete', next.error.kind, `${next.error.message ?? ''} | stap ${loopStand.stap} | ${Math.round((Date.now() - loopStand.begin) / 1000)}s`)
    return next(e)
  })
}
