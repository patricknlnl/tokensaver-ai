// What one request cost before the plugin and since, from the person's own chat logs on this computer (only the usage numbers are
// read; no text is kept and nothing leaves the computer). A comparison, not proof: the kind of work can differ between the periods.
// It is shown for information only and never counts for the share taken off the credit (that is only what the saver itself left out).
// It also looks back on compacting earlier (hooks/venster.ts counts that live, but only in a process that knew the engine's own
// threshold, so older versions and some chats were never counted): the same shadow, run afterwards over the chats since the plugin.
//   node hooks/perverzoek.mjs --sinds YYYY-MM-DD [--dagen 21] [--uit <path>] [--projecten <dir>]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { prijs } from './terugkijk.mjs'

// deel: the dollars per kind of token (fresh input, cache writes, cache reads, output); tok: the tokens per kind. Where the difference
// per request lies, measured; not why.
const vier = () => ({ in: 0, schrijf: 0, lees: 0, uit: 0 })
const leeg = () => ({ verzoeken: 0, usd: 0, context: 0, hulp: { verzoeken: 0, usd: 0 }, deel: vier(), tok: vier(), soort: {} })
const getal = x => (typeof x === 'number' && x > 0 ? x : 0)
/** One transcript line into the totals of the period it falls in; the same request (message id and request id) only once. */
export const telRegel = (som, regel, { voorVan, sinds, tot }, gezien, isHulp = false) => {
  if (!regel.includes('"usage"')) return
  let j
  try { j = JSON.parse(regel) } catch { return }
  const m = j?.message, u = m?.usage, t = Date.parse(j?.timestamp)
  if (!u || typeof m.model !== 'string' || m.model.startsWith('<') || !(t >= voorVan) || t >= tot) return
  const id = `${m.id}|${j.requestId}`
  if (gezien.has(id)) return
  gezien.add(id)
  const [i, s, l, o] = [u.input_tokens, u.cache_creation_input_tokens, u.cache_read_input_tokens, u.output_tokens].map(getal)
  const p = prijs(m.model, i + s + l)
  if (!p) return
  const vak = t < sinds ? som.voor : som.na
  const deel = { in: (i * p[0]) / 1e6, schrijf: (s * p[0] * 1.25) / 1e6, lees: (l * p[1]) / 1e6, uit: (o * p[2]) / 1e6 }
  const usd = deel.in + deel.schrijf + deel.lees + deel.uit
  vak.verzoeken++
  vak.context += i + s + l
  vak.usd += usd
  for (const [k, n] of [['in', i], ['schrijf', s], ['lees', l], ['uit', o]]) {
    vak.deel[k] += deel[k]
    vak.tok[k] += n
  }
  // a subagent: its own file, or an old-style sidechain line in the main file
  if (isHulp || j.isSidechain === true) {
    vak.hulp.verzoeken++
    vak.hulp.usd += usd
  }
  // the same counts per kind of chat and model family, so a later comparison puts like against like
  const f = familie(m.model)
  if (f) {
    const s = (vak.soort[`${isHulp || j.isSidechain === true ? 'hulp' : 'hoofd'}|${f}`] ||= { verzoeken: 0, usd: 0 })
    s.verzoeken++
    s.usd += usd
  }
}
export const nieuweSom = () => ({ voor: leeg(), na: leeg() })

// --- Compacting earlier, looked back on ---
/** Fewer automatic compactions than this for a model family in the period before: its threshold is not known, its chats not counted. */
export const MIN_COMPACT = 20
/** Output of a compaction's own request, on the high side (the log book shows 5,000 to 11,500), so the saving is not overstated. */
export const UIT_SAMENVATTING = 10_000
/** A compaction counts as caused by the plugin's window only well below the threshold before (near it, it would have come anyway). */
export const ONDER = 0.9
export const familie = m => (/fable|mythos/.test(m) ? 'fable' : /opus/.test(m) ? 'opus' : /sonnet/.test(m) ? 'sonnet' : /haiku/.test(m) ? 'haiku' : '')
/** One loop: a chat's main thread (without old-style sidechain lines) or one subagent's own file. */
export const nieuweLus = isHulp => ({ isHulp, model: '', ev: [], gezien: new Set() })
/**
 * One transcript line into a loop: an automatic compaction in the period before goes by model family (the model of the request
 * before it) into `voorCompact`; requests and compactions since the plugin go into the loop, in order.
 */
export const lusRegel = (lus, regel, { voorVan, sinds, tot }, voorCompact) => {
  if (!regel.includes('"usage"') && !regel.includes('compact_boundary')) return
  let j
  try { j = JSON.parse(regel) } catch { return }
  if (!lus.isHulp && j?.isSidechain === true) return
  const t = Date.parse(j?.timestamp)
  if (j?.type === 'system' && j.subtype === 'compact_boundary') {
    const n = j.compactMetadata?.preTokens, trigger = j.compactMetadata?.trigger, f = familie(lus.model)
    const voor = typeof n === 'number' && n > 0 ? n : null
    if (t >= voorVan && t < sinds && trigger === 'auto' && voor !== null && f) (voorCompact[f] ||= []).push(voor)
    if (t >= sinds && t < tot) lus.ev.push({ c: true, t, trigger, voor, model: lus.model })
    return
  }
  const m = j?.message, u = m?.usage
  if (!u || typeof m.model !== 'string' || m.model.startsWith('<')) return
  lus.model = m.model
  if (!(t >= sinds) || t >= tot) return
  const id = `${m.id}|${j.requestId}`
  if (lus.gezien.has(id)) return
  lus.gezien.add(id)
  const k = u.cache_creation
  lus.ev.push({ c: false, t, model: m.model, u: { i: getal(u.input_tokens), l: getal(u.cache_read_input_tokens), s: getal(u.cache_creation_input_tokens), e1h: getal(k?.ephemeral_1h_input_tokens), e5m: getal(k?.ephemeral_5m_input_tokens) } })
}
/** The engine's own threshold per model family before the plugin: the median size of its automatic compactions (at least MIN_COMPACT). */
export const drempels = voorCompact =>
  Object.fromEntries(
    Object.entries(voorCompact)
      .filter(([f, a]) => f && a.length >= MIN_COMPACT)
      .map(([f, a]) => [f, [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]]),
  )
const isDrempel = d => !!d && typeof d === 'object' && !Array.isArray(d) && Object.entries(d).every(([f, n]) => familie(f) === f && Number.isFinite(n) && n > 0)
// mirrors hooks/venster.ts: a request read cold (its context mostly written again), and what a request's input cost
const isKoud = u => { const ctx = u.i + u.l + u.s; return ctx > 20_000 && u.s > ctx / 2 && u.l < ctx / 4 }
const inKost = (u, p, uur) => {
  const een = Math.min(u.s, u.e1h)
  const schrijf = een || u.e5m ? (een * 2 + (u.s - een) * 1.25) * p[0] : u.s * p[0] * (uur ? 2 : 1.25)
  return (u.i * p[0] + schrijf + u.l * p[1]) / 1e6
}
/**
 * What compacting earlier saved over these loops (API value), against the threshold per family the engine had before the plugin:
 * the shadow of hooks/venster.ts (vensterStap, vensterCompact). A compaction well below that threshold is the window's; from there
 * the shadow keeps the larger context until it reaches the threshold itself, and the window's compaction is taken off at its cost.
 */
export const vensterTerug = (lussen, drempel, { onder = ONDER, uitSamenvatting = UIT_SAMENVATTING } = {}) => {
  const uit = { usd: 0, compacties: 0, verzoeken: 0 }
  for (const { isHulp, ev } of lussen) {
    let sch = null, laatste = null // laatste: the price of the loop's last request
    for (const e of ev) {
      if (e.c) {
        const T = drempel[familie(e.model)]
        const s = sch ? sch.s : e.voor
        // the real compaction near the threshold, or the shadow at it: it would have come without the window too
        if (e.trigger !== 'auto' || !T || s === null || s >= T || (e.voor ?? s) >= onder * T || !laatste) { sch = null; continue }
        const kost = ((e.voor ?? s) * laatste[1] + uitSamenvatting * laatste[2]) / 1e6
        uit.usd -= kost
        uit.compacties++
        sch = { s, kost, na: true, basis: sch?.basis }
        continue
      }
      const u = e.u, ctx = u.i + u.l + u.s
      const p = prijs(e.model, ctx)
      if (!p) continue
      laatste = p
      if (!sch) continue
      const T = drempel[familie(e.model)]
      if (!T) { sch = null; continue }
      const uur = u.e1h || u.e5m ? u.e1h >= u.e5m : !isHulp
      const w = p[0] * (uur ? 2 : 1.25)
      let s = sch.s + (sch.vorige === undefined ? 0 : ctx - sch.vorige), basis = sch.basis, usd
      if (sch.na) { basis = ctx; usd = (s * p[1]) / 1e6 - inKost(u, p, uur) }
      else if (s >= T) { const nieuw = Math.max(0, ctx - (sch.vorige ?? ctx)); s = (basis ?? ctx - nieuw) + nieuw; usd = sch.kost + (s * w) / 1e6 - inKost(u, p, uur) }
      else usd = ((s - ctx) * (isKoud(u) ? w : p[1])) / 1e6
      sch = { s, vorige: ctx, basis, kost: sch.kost }
      uit.usd += usd
      uit.verzoeken++
    }
  }

  return uit
}

const isGetallen = (o, n) => !!o && n.every(k => typeof o[k] === 'number' && Number.isFinite(o[k]) && o[k] >= 0)
/**
 * The period before the plugin is measured once and then kept: Claude Code removes chat logs after a while (30 days unless set
 * otherwise), so a later count of the same period only gets smaller. Same start day and same period: the larger count stays, with
 * its threshold per model family (a family only the other count knows is kept too).
 */
export const houdVoor = (oud, nieuw) => {
  const v = oud?.voor
  const isZelfde = oud?.v === 1 && oud.sinds === nieuw.sinds && oud.voorVan === nieuw.voorVan
  const isOudBeter = isZelfde && isGetallen(v, ['verzoeken', 'usd', 'context']) && v.verzoeken > nieuw.voor.verzoeken
  const dOud = isZelfde && isDrempel(v?.drempel) ? v.drempel : {}
  const dNieuw = isDrempel(nieuw.voor.drempel) ? nieuw.voor.drempel : {}
  if (!isOudBeter) return { ...nieuw, voor: { ...nieuw.voor, drempel: { ...dOud, ...dNieuw } } }
  const hulp = isGetallen(v.hulp, ['verzoeken', 'usd']) ? { hulp: { verzoeken: v.hulp.verzoeken, usd: v.hulp.usd } } : {}
  // the split per kind only with the totals it belongs to: an old count without it stays without it
  const VIER = ['in', 'schrijf', 'lees', 'uit']
  const pak = o => Object.fromEntries(VIER.map(k => [k, o[k]]))
  const delen = isGetallen(v.deel, VIER) && isGetallen(v.tok, VIER) ? { deel: pak(v.deel), tok: pak(v.tok) } : {}
  // the averages per kind and model come from the logs still on disk, even when the older totals are kept
  return { ...nieuw, voor: { verzoeken: v.verzoeken, usd: v.usd, context: v.context, ...hulp, ...delen, ...(nieuw.voor.soort ? { soort: nieuw.voor.soort } : {}), drempel: { ...dNieuw, ...dOud } }, voorBewaard: oud.voorBewaard ?? oud.gemaakt }
}

const bestanden = (dir, uit = []) => {
  let l
  try { l = fs.readdirSync(dir, { withFileTypes: true }) } catch { return uit }
  for (const e of l) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) bestanden(p, uit)
    else if (e.name.endsWith('.jsonl')) uit.push(p)
  }

  return uit
}

/** Every chat log changed since the period before began: the totals per period, the compactions before, and the loops since. */
export const leesAlles = async (dir, grens) => {
  const som = nieuweSom(), gezien = new Set(), voorCompact = {}, lussen = []
  for (const f of bestanden(dir)) {
    try { if (fs.statSync(f).mtimeMs < grens.voorVan) continue } catch { continue }
    const lus = nieuweLus(/[\\/]subagents[\\/]/.test(f))
    const rl = readline.createInterface({ input: fs.createReadStream(f, 'utf8'), crlfDelay: Infinity })
    for await (const r of rl) {
      telRegel(som, r, grens, gezien, lus.isHulp)
      lusRegel(lus, r, grens, voorCompact)
    }
    if (lus.ev.length) lussen.push({ isHulp: lus.isHulp, ev: lus.ev })
  }

  return { som, voorCompact, lussen }
}

const main = async () => {
  const a = process.argv.slice(2)
  const arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined }
  const sinds = Date.parse(`${arg('--sinds')}T00:00:00`)
  if (!Number.isFinite(sinds)) { console.error('--sinds YYYY-MM-DD ontbreekt'); process.exit(2) }
  const dagen = Number(arg('--dagen')) || 21
  const grens = { voorVan: sinds - dagen * 864e5, sinds, tot: Date.now() }
  const dir = arg('--projecten') ?? path.join(os.homedir(), '.claude', 'projects')
  const uitP = arg('--uit') ?? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'LeanMap', 'perverzoek.json')
  const { som, voorCompact, lussen } = await leesAlles(dir, grens)
  const dag = t => new Date(t).toLocaleDateString('sv-SE') // local date, as --sinds was given
  let oud = null
  try { oud = JSON.parse(fs.readFileSync(uitP, 'utf8')) } catch {}
  const pv = houdVoor(oud, { v: 1, gemaakt: new Date().toISOString(), voorVan: dag(grens.voorVan), sinds: dag(sinds), voor: { ...som.voor, drempel: drempels(voorCompact) }, na: som.na })
  const json = JSON.stringify({ ...pv, na: { ...pv.na, venster: vensterTerug(lussen, pv.voor.drempel) } })
  try { fs.mkdirSync(path.dirname(uitP), { recursive: true }); fs.writeFileSync(uitP, json) } catch {}
  console.log(json)
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
