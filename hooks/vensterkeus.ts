// The compaction window: sets it, reads the engine's own threshold, and words it for the panel.
import type { EngineInterface, SessionContextBreakdown } from 'claude-code'
import { lees } from './aanuit'
import { kiesVenster } from './beeld'
import { beeldLog } from './dagboek'
import { trap } from './geld'
import { getal } from './getallen'
import { map } from './map'
import { magHier } from './open'
import { t as tr } from './taal'
import { isTellend, leesMerk, merkTekst, motorGrens } from './venster'
import type { Merk } from './venster'

// Shared with other files: read and set as vensterkeusStaat.<name>.
export const vensterkeusStaat = {
  // Compacting earlier (venster.ts): the engine's own threshold before the plugin set its compaction window, and the model family it
  // was read for (geld.ts trap); null when the plugin did not set the window in this process or the threshold is not known.
  standaard: null as { drempel: number; familie: number } | null,
}

export const drempelVoor = (model: string) => (vensterkeusStaat.standaard && trap(model) === vensterkeusStaat.standaard.familie ? vensterkeusStaat.standaard.drempel : null)
export const ctxNu = new Map<string, number>() // loop -> its context at its last request
export const wachtKost = new Map<string, number>() // loop -> what its summary made ahead of time cost, until the compaction that uses it

// Compacting earlier: a chat past 200,000 tokens costs more per request, and since 0.37.0 the stretch before a compaction is kept
// as a file that Read gives back as images. LeanMap/compactvenster holds the window in tokens (100000 or more), or 0 for "leave it".
// Without that file: 200,000 while there is credit and the person has not set a window themselves. No longer tied to images (22 Dec 2026):
// over 711 compactions reading files again cost about $7 more against $460 saved, counted from Claude Code's own 400k (toernooi/venster).
// Before it sets the window it reads the engine's own threshold for the session's model: what compacting earlier saves is calculated
// against it (venster.ts). TOKENSAVER_VENSTER keeps both for this process, with the person's own window it replaced, so a reload or another
// chat in it knows the window is the plugin's, and "leave it to Claude Code" or tokensaver off puts back what was there without it.
async function drempelNu($: EngineInterface) {
  return $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown?.autoCompactThreshold ?? null, () => null)
}
// A chat that goes on with another model: the engine's own threshold was read for the model the window was set under, and counts
// for that family alone. So it is read anew for the new one, with the plugin's window off for the length of that one read; the
// window goes back whatever the read gave. Once per family, so a model whose threshold does not count is not read at every request.
let hermeten = 0
export async function hermeet($: EngineInterface, model: string) {
  const familie = trap(model.toLowerCase())
  if (familie <= 0 || familie === hermeten || vensterkeusStaat.standaard?.familie === familie) return
  const eigen = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const merk = leesMerk(await $.env.get('TOKENSAVER_VENSTER'))
  if (merk === null || merk.venster !== eigen || merk.familie === familie) return
  hermeten = familie
  const uit = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', merk.was)
  if ((uit as { deny?: unknown }).deny) return
  const b = await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown, () => undefined)
  const terug = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', merk.venster)
  if ((terug as { deny?: unknown }).deny) {
    // the window could not go back: it is the person's own again, and nothing is counted
    await $.env.set('TOKENSAVER_VENSTER', undefined)
    vensterkeusStaat.standaard = null
    await beeldLog($, { k: 'venster', venster: merk.was ? Number(merk.was) : 0, was: Number(merk.venster), gezet: false, opnieuw: true, na: await drempelNu($) })

    return
  }
  // the engine must have answered for this very model, or the old threshold stays as it was
  if (!b || trap(b.model.toLowerCase()) !== familie) return
  const grens = b.isAutoCompactEnabled ? b.autoCompactThreshold : undefined
  const drempel = typeof grens === 'number' && Number.isFinite(grens) && grens > 0 ? motorGrens(Math.round(grens), b.autocompactSource, b.model) : 0
  const nieuw: Merk = { ...merk, drempel, familie }
  vensterkeusStaat.standaard = isTellend(nieuw) ? { drempel, familie } : null
  await $.env.set('TOKENSAVER_VENSTER', merkTekst(nieuw))
  await beeldLog($, { k: 'venster', venster: Number(merk.venster), was: Number(merk.venster), gezet: true, opnieuw: true, drempel: drempel || null, gemeld: grens ?? null, bron: b.autocompactSource ?? null, model: b.model, telt: isTellend(nieuw), na: await drempelNu($) })
}
export async function zetVenster($: EngineInterface) {
  hermeten = 0
  const m = await map($)
  const bestand = await $.fs.read(`${m}/LeanMap/compactvenster`).catch(() => null)
  const isUit = await lees($).catch(() => false)
  const eigen = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const merk = leesMerk(await $.env.get('TOKENSAVER_VENSTER'))
  // a mark an older version left holds the general limit of the model as the threshold: held to the same figure
  const ons = merk !== null && merk.venster === eigen ? { ...merk, drempel: motorGrens(merk.drempel, undefined) } : null
  // the window without the plugin: the person's own, which the mark keeps while the plugin's window stands
  const zelf = ons ? ons.was : eigen
  vensterkeusStaat.standaard = ons && isTellend(ons) ? { drempel: ons.drempel, familie: ons.familie } : null
  const wil = isUit ? null : kiesVenster(bestand, zelf, await magHier($, 'begin'))
  if (wil === null) {
    if (!ons) return
    const r = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', zelf)
    const gezet = !(r as { deny?: unknown }).deny
    if (gezet) {
      await $.env.set('TOKENSAVER_VENSTER', undefined)
      vensterkeusStaat.standaard = null
    }
    await beeldLog($, { k: 'venster', venster: zelf ? Number(zelf) : 0, was: Number(eigen), gezet, terug: true, na: await drempelNu($) })

    return
  }
  if (wil === eigen) return
  const b = ons ? undefined : await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown, () => undefined)
  // automatic never goes over the person's own choice: a window in Claude Code's settings, or compacting switched off
  if (bestand === null && !ons && b && (!b.isAutoCompactEnabled || b.autocompactSource === 'settings')) return
  const grens = b?.isAutoCompactEnabled ? b.autoCompactThreshold : undefined
  const drempel = ons ? ons.drempel : typeof grens === 'number' && Number.isFinite(grens) && grens > 0 ? motorGrens(Math.round(grens), b?.autocompactSource, b?.model) : 0
  const familie = ons ? ons.familie : b ? trap(b.model.toLowerCase()) : 0
  const r = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', wil)
  const gezet = !(r as { deny?: unknown }).deny
  const nieuw: Merk = { venster: wil, drempel, familie, ...(zelf ? { was: zelf } : {}) }
  // counted only for a window the plugin set that compacts before the engine's own threshold would (venster.ts isTellend)
  if (gezet) {
    vensterkeusStaat.standaard = isTellend(nieuw) ? { drempel, familie } : null
    await $.env.set('TOKENSAVER_VENSTER', merkTekst(nieuw))
  }
  // na: the threshold the engine reports right after, so the log shows whether the window took effect
  await beeldLog($, { k: 'venster', venster: Number(wil), was: eigen ? Number(eigen) : 0, gezet, drempel: drempel || null, gemeld: grens ?? null, bron: ons ? 'merk' : (b?.autocompactSource ?? null), model: ons ? familie : (b?.model ?? null), telt: gezet && isTellend(nieuw), na: await drempelNu($) })
}
// The person's choice, from the panel or /tokensaver venster: kept in LeanMap/compactvenster ('' takes the file away: automatic) and put
// to work in this process at once.
export async function kiesVensterKeuze($: EngineInterface, keuze: string) {
  const pad = `${await map($)}/LeanMap/compactvenster`
  if (keuze === '') await $.fs.remove(pad).catch(() => undefined)
  else await $.fs.write(pad, keuze)
  await zetVenster($)
}
// The window as it stands: the person's choice ('' automatic, '0' Claude Code decides, or the tokens), whether the window in this process
// is the plugin's, and the engine's own figures for this chat (what /context shows; measured by the engine, not by the plugin).
type VensterStand = { keuze: string; isOns: boolean; b: SessionContextBreakdown | undefined }
export async function vensterStand($: EngineInterface): Promise<VensterStand> {
  const ruw = await $.fs.read(`${await map($)}/LeanMap/compactvenster`).catch(() => null)
  const eigen = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const merk = leesMerk(await $.env.get('TOKENSAVER_VENSTER'))
  const b = await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown, () => undefined)

  return { keuze: ruw === null ? '' : (kiesVenster(ruw, undefined, false) ?? '0'), isOns: merk !== null && merk.venster === eigen, b }
}
export const vensterNaam = (keuze: string) => (keuze === '' ? tr('automatisch', 'automatic') : keuze === '0' ? tr('Claude Code kiest', 'Claude Code decides') : getal(Number(keuze)))
const vensterBron = (v: VensterStand) => {
  const bron = v.b?.autocompactSource ?? ''
  if (bron === 'env') return v.isOns ? tr('gezet door tokensaver.ai', 'set by tokensaver.ai') : tr('je eigen CLAUDE_CODE_AUTO_COMPACT_WINDOW', 'your own CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const namen: Record<string, [string, string]> = {
    settings: ['je instellingen van Claude Code', 'your Claude Code settings'],
    clientdata: ['je account', 'your account'],
    experiment: ['een proef van Claude Code', 'a Claude Code experiment'],
    'model-default': ['de standaard voor het model', 'the model default'],
    'unknown-model': ['de standaard voor een onbekend model', 'the default for an unknown model'],
    auto: ['de grens van het model', "the model's limit"],
  }
  const n = namen[bron]

  return n ? tr(n[0], n[1]) : bron
}
export const vensterNuTekst = (v: VensterStand) => {
  const b = v.b
  if (!b) return ''

  return b.isAutoCompactEnabled && typeof b.autoCompactThreshold === 'number'
    ? tr(
        `Nu in deze chat: ${getal(b.totalTokens)} tokens; Claude Code vat samen bij ${getal(b.autoCompactThreshold)}; venster ${getal(b.rawMaxTokens)}, ${vensterBron(v)}.`,
        `Now in this chat: ${getal(b.totalTokens)} tokens; Claude Code compacts at ${getal(b.autoCompactThreshold)}; window ${getal(b.rawMaxTokens)}, ${vensterBron(v)}.`,
      )
    : tr(`Nu in deze chat: ${getal(b.totalTokens)} tokens; automatisch samenvatten staat uit in Claude Code.`, `Now in this chat: ${getal(b.totalTokens)} tokens; auto-compact is off in Claude Code.`)
}
