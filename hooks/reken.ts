// Books one answered request: what the tokens left out were worth in it.
import type { EngineInterface } from 'claude-code'
import { spaarBron } from './abonnement'
import { logRegel } from './dagboek'
import { erbij, isUur, kostErbij, kosten, modelWinst, stap, vensterErbij, volNaam } from './geld'
import type { Verbruik } from './geld'
import { vandaag } from './getallen'
import { beginDelen, kasboekStaat, laadKas, tellers, van } from './kasboek'
import { deelErbij, draadNaam } from './logboek'
import type { Deel as LogDeel } from './logboek'
import { chatId } from './map'
import { modelStaat, verlaagd, zelfLager } from './model'
import { tekenPaneel } from './paneelstand'
import { GESCHAT_FABLE, GESCHAT_ZELF, START_TEKENS, TELLERS, boekSpaar, deelStap, leegDeel, lijstStap, lijstTekens, rondeKost } from './spaar'
import { spaarboekStaat } from './spaarboek'
import { waarde } from './tabel'
import { extraRonde, korter, leesLui, lijstGelogd, lijsten, maat, motorLui, onsLui } from './toollijst'
import { metSchaduw, schaduwVan, vensterStap } from './venster'
import { ctxNu, drempelVoor, hermeet } from './vensterkeus'

// One answered request: what the tokens left out were worth in it. Waits for the counts before it.
export function reken($: EngineInterface, draad: string, u: Verbruik, log?: { deel: LogDeel; kas: number }) {
  kasboekStaat.rij = kasboekStaat.rij.then(async () => {
    const g = await laadKas($)
    const nu = await van($, `-${await chatId($)}`)
    kasboekStaat.kas = stap(g, draad, u, nu.in, nu.uit)
    const gevraagd = verlaagd.get(draad)
    const modelVoor = kasboekStaat.kas.modelUsd ?? 0
    if (gevraagd) kasboekStaat.kas = modelWinst(kasboekStaat.kas, gevraagd, u)
    kasboekStaat.vuil = true
    // the shorter tool list goes along with every request of this loop (calculated from the descriptions; schemas not counted)
    const l = lijsten.get(draad)
    let lijst: { usd: number; tokens: number } | null = null
    if (l) {
      const isLijstNu = (draad !== '' && !l.isVork) || (await leesLui($)).klaar
      const tokens = Math.round(lijstTekens(l, maat, onsLui, motorLui, korter, isLijstNu) / START_TEKENS)
      const usd = lijstStap(tokens, u, draad) - (isLijstNu ? l.rondes * rondeKost(u) : 0)
      l.rondes = 0
      kasboekStaat.kas = erbij(kasboekStaat.kas, usd)
      lijst = { usd, tokens: Math.max(0, tokens - l.geboekt) }
      l.geboekt = Math.max(l.geboekt, tokens)
      if ((lijstGelogd.get(draad) ?? 0) !== tokens) {
        if (lijstGelogd.size > 300) lijstGelogd.clear()
        lijstGelogd.set(draad, tokens)
        void logRegel($, { k: 'lijst', d: draadNaam(draad), tokens, nu: isLijstNu ? 1 : 0, lui: onsLui.size, geladen: l.geladen.size, weg: l.weg.size, korter: [...korter.values()].reduce((a, b) => a + b, 0) })
      }
    }
    // the Read of a pasted message or of the memory file was an extra request: what reading the chat once more cost, off the images' saving
    const rondes = extraRonde.get(draad) ?? 0
    extraRonde.delete(draad)
    const rondeUsd = -rondes * rondeKost(u)
    kasboekStaat.kas = kostErbij(kasboekStaat.kas, rondeUsd)
    // the chat went on with another model: the engine's own threshold is read anew for it, or the count below would stop
    if (draad === '') await hermeet($, u.model).catch(() => undefined)
    // compacting earlier: the context the loop would have had without the plugin's window goes along with it (calculated)
    ctxNu.set(draad, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
    const sch = schaduwVan(kasboekStaat.kas, draad)
    const vroeg = sch ? vensterStap(sch, u, isUur(u, draad), drempelVoor(u.model)) : null
    if (vroeg) kasboekStaat.kas = metSchaduw(vensterErbij(kasboekStaat.kas, vroeg.usd), draad, vroeg.schaduw)
    if (log) log.kas = kasboekStaat.kas.usd - g.usd // what the cash book added for this request: the log's check on the parts
    try {
      const bron = await spaarBron($)
      const dag = await vandaag($)
      const boek = (naam: string, usd: number, tokens: number) => {
        spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, dag, naam, bron, usd, tokens)
        deelErbij(log?.deel, naam, usd, tokens)
      }
      const d = await beginDelen($)
      const t = await tellers($)
      for (const [naam] of TELLERS) {
        const w = t[naam] ?? { in: 0, uit: 0 }
        const r = deelStap(d[naam] ?? leegDeel(w.in, w.uit), draad, u, w.in, w.uit)
        d[naam] = r.deel
        boek(naam, r.usd, r.tokens)
      }
      boek('model', (kasboekStaat.kas.modelUsd ?? 0) - modelVoor, 0)
      const hoofd = zelfLager.get(draad)
      const duur = hoofd ? kosten(volNaam(hoofd), u) : null
      const echt = hoofd ? kosten(u.model, u) : null
      if (duur !== null && echt !== null && duur > echt) boek(GESCHAT_ZELF, duur - echt, 0)
      // a subagent off Fable while the main chat runs on Fable: what its tokens had cost on Fable left the Fable budget (calculated)
      if (draad !== '' && waarde<boolean>('FABLE_BUDGET', modelStaat.hoofdModelNu) && !waarde<boolean>('FABLE_BUDGET', u.model)) boek(GESCHAT_FABLE, kosten('claude-fable-5-2', u) ?? 0, 0)
      if (lijst) boek('start', lijst.usd, lijst.tokens)
      if (rondeUsd !== 0) boek('beeld', rondeUsd, 0)
      if (vroeg) boek('venster', vroeg.usd, 0)
      spaarboekStaat.spaarVuil = true
      tekenPaneel($)
    } catch {
      // the day book never stands in the way of the cash book
    }
  }).catch(() => undefined)

  return kasboekStaat.rij
}
