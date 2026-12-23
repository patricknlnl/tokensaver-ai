// The hook on compacting: the instruction, the summary and what it saved.
import type { On } from 'claude-code'
import { lees } from './aanuit'
import { spaarBron } from './abonnement'
import { beeldGeteld } from './beeldwerk'
import { gemeten } from './beginkort'
import { beurtStaat } from './beurt'
import { logRegel } from './dagboek'
import { samengevat, vensterErbij } from './geld'
import { gesprekStaat, leesKort, samenZoekbaar, vooraf } from './gesprek'
import { vandaag } from './getallen'
import { kasboekStaat, laadKas } from './kasboek'
import { ketenBron } from './ketenlog'
import { leesLesAan, lesVoorInstructie, lessenUit } from './lesboek'
import { draadNaam, r6, soort as logSoort, tokensVan } from './logboek'
import { chatId, meldVeilig } from './map'
import { compactKost, modelVan, zorgModel } from './model'
import { boekSpaar, deelSamengevat } from './spaar'
import type { Deel } from './spaar'
import { spaarboekStaat } from './spaarboek'
import { kortInstructie } from './terugzoek'
import { lijsten, nieuweLijst, toollijstStaat } from './toollijst'
import { uitGezien } from './uitvoer'
import { metSchaduw, schaduwVan, vensterCompact } from './venster'
import { ctxNu, drempelVoor, vensterkeusStaat, wachtKost } from './vensterkeus'
import { naSamenKort, samenvatBeeld } from './verderkort'

export const haakSamenvat = (on: On): void => {
  on('session.compact', async ($, e, next) => {
    await zorgModel($).catch(() => undefined)
    const draad = e.agentId ?? ''
    const kort = gesprekStaat.zoekHier && e.agentId === undefined && (await leesKort($).catch(() => false))
    // a summary made ahead of time was already asked to be short: other instructions now would have it made, and paid, once more
    const klaar = e.trigger !== 'precompute' && vooraf.delete(draad) && e.trigger === 'auto'
    // lessons: asked for behind the short-summary instruction, and read out of the summary once, when it is made
    const lesOn = kort && (await leesLesAan($).catch(() => false))
    const lesZin = lesOn && kort && !klaar ? await lesVoorInstructie($) : null
    const rauw = await next(kort && !klaar ? { ...e, instructions: kortInstructie(await chatId($), e.instructions) + (lesZin ? `\n\n${lesZin}` : '') } : e)
    // only a summary that was asked for lessons gives them: a block it quotes from a file otherwise stays what it is, text
    if (lesZin !== null) await lessenUit($, rauw)
    if (kort && e.trigger === 'precompute' && rauw.skip === undefined) vooraf.add(draad)
    const zoekbaar = kort || klaar ? await samenZoekbaar($, e, rauw) : rauw
    const isAangevuld = zoekbaar !== rauw // short, and what it leaves out can be searched: only then compacting earlier is the plugin's own work
    const r = await naSamenKort($, e, kort || klaar ? zoekbaar : await samenvatBeeld($, e, rauw))
    // a summary made ahead of time: its request is paid now; the compaction that uses it reports none
    if (e.trigger === 'precompute') {
      const k = r.skip === undefined && r.usage ? compactKost(draad, r.usage) : null
      if (k !== null) wachtKost.set(draad, k)
      if (r.skip === undefined) await logRegel($, { k: 'compact', d: draadNaam(e.agentId), trigger: 'precompute', ...tokensVan(r.usage), usd: k === null ? null : r6(k) })

      return r
    }
    if (r.skip !== undefined) {
      await logRegel($, { k: 'compact', d: draadNaam(e.agentId), trigger: logSoort(e.trigger, 20), overgeslagen: 1 })

      return r
    }
    uitGezien.delete(draad) // after compacting the earlier outputs are gone from the chat
    beeldGeteld.clear() // and the images: a Read as text after it is no second read of the same
    ketenBron.length = 0 // and the chain's images
    // so are the tools a ToolSearch loaded; the engine's notes come again, shortened again, and count again
    lijsten.get(draad)?.geladen.clear()
    for (const k of gemeten) if (k.split('|')[1] === draad) gemeten.delete(k)
    const wacht = wachtKost.get(draad)
    const isDubbel = r.usage !== undefined && wacht !== undefined // the engine made it anew after all: both requests were paid
    const eigenKost = r.usage ? compactKost(draad, r.usage) : (wacht ?? null)
    const kost = isDubbel && eigenKost !== null ? eigenKost + wacht : eigenKost
    wachtKost.delete(draad)
    const voor = ctxNu.get(draad) ?? r.tokensBefore ?? null
    ctxNu.delete(draad)
    // in line with the requests' counts (reken), so a subagent's request counted at the same time does not undo it
    kasboekStaat.rij = kasboekStaat.rij
      .then(async () => {
        let g = samengevat(await laadKas($), draad)
        if (kasboekStaat.delen) for (const n of Object.keys(kasboekStaat.delen)) kasboekStaat.delen[n] = deelSamengevat(kasboekStaat.delen[n] as Deel, draad)
        // compacting earlier: a compaction the plugin's window caused costs its request, and starts or moves the loop's shadow
        const v = vensterCompact(schaduwVan(g, draad), drempelVoor(modelVan(draad)), voor, eigenKost, e.trigger === 'auto', vensterkeusStaat.standaard !== null && isAangevuld, isDubbel ? wacht : 0)
        g = metSchaduw(vensterErbij(g, v.usd), draad, v.schaduw)
        kasboekStaat.kas = g
        kasboekStaat.vuil = true
        await logRegel($, {
          k: 'compact',
          d: draadNaam(e.agentId),
          trigger: logSoort(e.trigger, 20),
          ...tokensVan(r.usage),
          usd: kost === null ? null : r6(kost),
          ...(voor !== null ? { voor } : {}),
          ...(typeof r.tokensAfter === 'number' ? { na: r.tokensAfter } : {}),
          ...(v.usd !== 0 ? { venster: r6(v.usd) } : {}),
          ...(isDubbel ? { dubbel: 1 } : {}),
          ...(isAangevuld ? { zoekbaar: 1 } : {}),
        })
        if (v.usd !== 0)
          try {
            spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, await vandaag($), 'venster', await spaarBron($), v.usd, 0)
            spaarboekStaat.spaarVuil = true
          } catch {
            // the day book never stands in the way of the cash book
          }
      })
      .catch(() => undefined)
    if (e.agentId !== undefined) return r
    beurtStaat.gecompact = true
    if (e.trigger === 'manual' && !toollijstStaat.opnieuw && !(await lees($))) await nieuweLijst($)

    return r
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'session.compact', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
