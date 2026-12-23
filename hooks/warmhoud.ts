// Keeps the cache warm through a pause, or compacts just before a long one.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { spaarBron } from './abonnement'
import { bewaarSpaar } from './afschrijf'
import { beurtStaat } from './beurt'
import { logRegel } from './dagboek'
import { vandaag } from './getallen'
import { r6, soort as logSoort, tokensVan } from './logboek'
import { chatId, map } from './map'
import { compactKost } from './model'
import { magHier } from './open'
import { leesPauzeSamen, uitslagPauze, waaromPauze, winstWaarde } from './pauze'
import type { Wacht } from './pauze'
import { boekSpaar } from './spaar'
import { spaarboekStaat } from './spaarboek'
import { t as tr } from './taal'
import { TTL_MS, WARM_MEEST, duur, forkKost, leesKost, leesMax, magWarm, waaromNiet, wachtMs } from './warm'
import type { Laatste, WarmNiet } from './warm'
import { isVanzelfUit } from './zelfuit'

// Shared with other files: read and set as warmhoudStaat.<name>.
export const warmhoudStaat = {
  // Keeping the cache warm through a pause (warm.ts): LeanMap/warmhouden holds how many times per pause; each read is logged in LeanMap/warm.jsonl.
  laatste: null as Laatste | null,
  eigen5: false, // trial cache5m: the plugin set 5m at this session's start (cache5.ts); not kept across a reload
  warmGedaan: 0,
  warmSinds: null as number | null, // the last real request before the reads of this pause
  warmKost: 0, // what the reads of this pause cost
  pauzeGedaan: false, // this pause had its compaction; a real request starts a new pause
  pauzeWacht: null as Wacht | null,
}

let warmTimer: { cancel: () => void } | null = null
export async function leesWarm($: EngineInterface) {
  try {
    return (await magHier($, 'warmhouden')) && !(await isVanzelfUit($, 'warm')) ? leesMax(await $.fs.read(`${await map($)}/LeanMap/warmhouden`)) : 0
  } catch {
    return 0
  }
}
// Trial cache5m: with the plugin's 5m cache the reads per pause are WARM_MEEST whatever the setting (a 1h cache keeps the setting).
const warmMax = (n: number) => (n > 0 && warmhoudStaat.eigen5 && !(warmhoudStaat.laatste?.isUur ?? false) ? WARM_MEEST : n)
export const stopWarm = () => {
  warmTimer?.cancel()
  warmTimer = null
}
// Compacting just before a long pause (pauze.ts): LeanMap/pauzesamen holds 1 for the trial. At most one per pause, and never while
// keeping warm still has a read to make; its gain is counted at the first real request after it (pauzeWacht).
let pauzeTimer: { cancel: () => void } | null = null
async function leesPauze($: EngineInterface) {
  try {
    return (await magHier($, 'warmhouden')) && leesPauzeSamen(await $.fs.read(`${await map($)}/LeanMap/pauzesamen`).catch(() => ''))
  } catch {
    return false
  }
}
export const stopPauze = () => {
  pauzeTimer?.cancel()
  pauzeTimer = null
}
async function warmNogIn($: EngineInterface) {
  return warmMax(await leesWarm($)) > warmhoudStaat.warmGedaan
}
// The timer goes off where the next keep-warm read would have gone out (five minutes before the hour is over).
export async function planPauze($: EngineInterface) {
  stopPauze()
  if (!warmhoudStaat.laatste || duur(warmhoudStaat.laatste, warmhoudStaat.eigen5) === null || beurtStaat.bezig || warmhoudStaat.pauzeGedaan || (await lees($)) || !(await leesPauze($)) || (await warmNogIn($))) return
  const nu = await $.clock.now()
  pauzeTimer = $.clock.after(Math.max(1000, wachtMs(warmhoudStaat.laatste, nu, warmhoudStaat.eigen5)), () => void pauze($).catch(() => undefined))
}
async function pauze($: EngineInterface) {
  pauzeTimer = null
  const l = warmhoudStaat.laatste
  const nu = await $.clock.now()
  const aan = !(await lees($)) && (await leesPauze($))
  const niet = waaromPauze(l, nu, { aan, bezig: beurtStaat.bezig, warmNog: await warmNogIn($), gedaan: warmhoudStaat.pauzeGedaan, eigen5: warmhoudStaat.eigen5, gelezen: warmhoudStaat.warmGedaan })
  if (niet !== '') {
    if (niet !== 'uit') await logRegel($, { k: 'pauze', niet })

    return
  }
  if (!l) return
  warmhoudStaat.pauzeGedaan = true // one per pause, whatever comes of it
  let r: { skip?: string; tokensBefore?: number; tokensAfter?: number; usage?: Parameters<typeof compactKost>[1] } | null = null
  try {
    // our own session.compact hook hears this call too (trigger 'plugin'): it logs the compaction, and books no window gain for it
    r = await $.session.compact()
  } catch (x) {
    await logRegel($, { k: 'pauze', niet: 'fout', regel: String((x as Error)?.message ?? '').slice(0, 120) })

    return
  }
  if (r === null) return
  const u = uitslagPauze(r, l.ctx)
  if (!u.ok) {
    await logRegel($, { k: 'pauze', niet: u.niet })

    return
  }
  const kost = r.usage ? compactKost('', r.usage) : null
  const d = duur(l, warmhoudStaat.eigen5) ?? TTL_MS
  const gain = u.na !== null ? winstWaarde(l.model, u.voor, u.na, d) : 0
  warmhoudStaat.pauzeWacht = gain > 0 ? { at: l.at, usd: gain, d } : null
  // the chat is a summary now: keeping warm reads it no more, and the reads' saving is not counted on it
  warmhoudStaat.laatste = null
  warmhoudStaat.warmSinds = null
  warmhoudStaat.warmKost = 0
  stopWarm()
  try {
    spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, await vandaag($), 'pauze', await spaarBron($), kost === null ? 0 : -kost, 0)
    spaarboekStaat.spaarVuil = true
    await bewaarSpaar($)
  } catch {
    // the day book never stands in the way of the chat
  }
  $.ui.toast(tr('tokensaver.ai: het gesprek is samengevat, zodat het opnieuw schrijven na de pauze klein blijft.', 'tokensaver.ai: the chat was summarised to save the re-write after the pause.'))
  await logRegel($, { k: 'pauze', voor: u.voor, na: u.na, usd: kost === null ? null : r6(kost), winst: r6(gain) })
}
// Why a pause gets no read, in the log book, so that a pause that went cold anyway can be explained: a state (no request yet, no
// hour, too small) once per process, an event (late: the computer slept; a turn ran; the most reads done) each time.
const warmNietGehad = new Set<string>()
async function warmNiet($: EngineInterface, r: WarmNiet | 'bezig', nu: number) {
  if (r === '' || r === 'uit') return
  if (r === 'geen-verzoek' || r === 'geen-uur' || r === 'klein') {
    if (warmNietGehad.has(r)) return
    warmNietGehad.add(r)
  }
  await logRegel($, { k: 'warmniet', r, stil: warmhoudStaat.laatste ? Math.round((nu - (warmhoudStaat.warmSinds ?? warmhoudStaat.laatste.at)) / 60000) : -1, keer: warmhoudStaat.warmGedaan })
}
export async function planWarm($: EngineInterface) {
  stopWarm()
  if (await lees($)) return
  const max = warmMax(await leesWarm($))
  if (max <= 0) return
  const nu = await $.clock.now()
  const ms = warmhoudStaat.laatste ? wachtMs(warmhoudStaat.laatste, nu, warmhoudStaat.eigen5) : 0
  // what will stand in the way when the read is due: five minutes before the hour is over, or now when that has passed
  const niet = waaromNiet(warmhoudStaat.laatste, nu + Math.max(0, ms), warmhoudStaat.warmGedaan, max, warmhoudStaat.eigen5)
  if (niet !== '') await warmNiet($, niet, nu)
  else warmTimer = $.clock.after(Math.max(1000, ms), () => void warm($).catch(() => undefined))
}
async function warm($: EngineInterface) {
  warmTimer = null
  const l = warmhoudStaat.laatste
  const nu = await $.clock.now()
  if (beurtStaat.bezig) return warmNiet($, 'bezig', nu)
  if (await lees($)) return
  const max = warmMax(await leesWarm($))
  if (!magWarm(l, nu, warmhoudStaat.warmGedaan, max, warmhoudStaat.eigen5)) return warmNiet($, waaromNiet(l, nu, warmhoudStaat.warmGedaan, max, warmhoudStaat.eigen5), nu)
  const vijf = warmhoudStaat.eigen5 && !l.isUur // the plugin's 5m cache: its reads are logged, not booked
  // no effort named and no tools: nothing moves ahead of the prompt, so the chat is read from the cache as it stands
  const r = await $.model.fork({ prompt: 'A keep-alive from a plugin, not from the user: reply with only the word ok, at once, without thinking it over.' })
  const u = r.isAnswered ? r.usage : null
  const gelezen = u?.cache_read_input_tokens ?? 0
  const geschreven = u?.cache_creation_input_tokens ?? 0
  const isGelukt = gelezen > 0.5 * l.ctx && geschreven < 0.2 * l.ctx
  warmhoudStaat.warmGedaan = isGelukt ? warmhoudStaat.warmGedaan + 1 : 99 // read too little or wrote the chat: not again in this pause
  await logRegel($, { k: 'warm', m: logSoort(l.model), ...tokensVan(u), usd: u ? r6(forkKost(l.model, u)) : 0, gelukt: isGelukt ? 1 : 0, duur: vijf ? '5m' : '1h' })
  const regel = { t: new Date(nu).toISOString(), chat: await chatId($).catch(() => ''), ctx: l.ctx, model: l.model, gelezen, geschreven, uit: u?.output_tokens ?? 0, usdLezen: leesKost(l), isGelukt, keer: warmhoudStaat.warmGedaan }
  const pad = `${await map($)}/LeanMap/warm.jsonl`
  await $.fs.write(pad, `${await $.fs.read(pad).catch(() => '')}${JSON.stringify(regel)}\n`).catch(() => undefined)
  // what the read itself cost goes into the day book as a loss; what it saved is booked when the next request shows it
  try {
    if (!vijf) {
      warmhoudStaat.warmKost += u ? forkKost(l.model, u) : 0
      spaarboekStaat.spaar = boekSpaar(spaarboekStaat.spaar, await vandaag($), 'warm', await spaarBron($), u ? -forkKost(l.model, u) : 0, 0)
      spaarboekStaat.spaarVuil = true
      await bewaarSpaar($)
    }
  } catch {
    // the day book never stands in the way
  }
  if (!isGelukt || beurtStaat.bezig) return
  if (warmhoudStaat.warmSinds === null) warmhoudStaat.warmSinds = l.at
  warmhoudStaat.laatste = { ...l, at: nu }
  await planWarm($)
  await planPauze($)
}
