// What one request cost before the plugin and since, from the person's own chat logs on this computer (only the usage numbers are
// read; no text is kept and nothing leaves the computer). A comparison, not proof: the kind of work can differ between the periods.
// It is shown for information only and never counts for the share taken off the credit (that is only what the saver itself left out).
//   node hooks/perverzoek.mjs --sinds YYYY-MM-DD [--dagen 21] [--uit <path>] [--projecten <dir>]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { prijs } from './terugkijk.mjs'

const leeg = () => ({ verzoeken: 0, usd: 0, context: 0 })
/** One transcript line into the totals of the period it falls in; the same request (message id and request id) only once. */
export const telRegel = (som, regel, { voorVan, sinds, tot }, gezien) => {
  if (!regel.includes('"usage"')) return
  let j
  try { j = JSON.parse(regel) } catch { return }
  const m = j?.message, u = m?.usage, t = Date.parse(j?.timestamp)
  if (!u || typeof m.model !== 'string' || m.model.startsWith('<') || !(t >= voorVan) || t >= tot) return
  const id = `${m.id}|${j.requestId}`
  if (gezien.has(id)) return
  gezien.add(id)
  const [i, s, l, o] = [u.input_tokens, u.cache_creation_input_tokens, u.cache_read_input_tokens, u.output_tokens].map(x => (typeof x === 'number' && x > 0 ? x : 0))
  const p = prijs(m.model, i + s + l)
  if (!p) return
  const vak = t < sinds ? som.voor : som.na
  vak.verzoeken++
  vak.context += i + s + l
  vak.usd += (i * p[0] + s * p[0] * 1.25 + l * p[1] + o * p[2]) / 1e6
}
export const nieuweSom = () => ({ voor: leeg(), na: leeg() })
/**
 * The period before the plugin is measured once and then kept: Claude Code removes chat logs after a while (30 days unless set
 * otherwise), so a later count of the same period only gets smaller. Same start day and same period: the larger count stays.
 */
export const houdVoor = (oud, nieuw) => {
  const v = oud?.voor
  const isZelfde = oud?.v === 1 && oud.sinds === nieuw.sinds && oud.voorVan === nieuw.voorVan
  const isGoed = v && [v.verzoeken, v.usd, v.context].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0)

  return isZelfde && isGoed && v.verzoeken > nieuw.voor.verzoeken ? { ...nieuw, voor: { verzoeken: v.verzoeken, usd: v.usd, context: v.context }, voorBewaard: oud.voorBewaard ?? oud.gemaakt } : nieuw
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

const main = async () => {
  const a = process.argv.slice(2)
  const arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined }
  const sinds = Date.parse(`${arg('--sinds')}T00:00:00`)
  if (!Number.isFinite(sinds)) { console.error('--sinds YYYY-MM-DD ontbreekt'); process.exit(2) }
  const dagen = Number(arg('--dagen')) || 21
  const grens = { voorVan: sinds - dagen * 864e5, sinds, tot: Date.now() }
  const dir = arg('--projecten') ?? path.join(os.homedir(), '.claude', 'projects')
  const uitP = arg('--uit') ?? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'LeanMap', 'perverzoek.json')
  const som = nieuweSom(), gezien = new Set()
  for (const f of bestanden(dir)) {
    try { if (fs.statSync(f).mtimeMs < grens.voorVan) continue } catch { continue }
    const rl = readline.createInterface({ input: fs.createReadStream(f, 'utf8'), crlfDelay: Infinity })
    for await (const r of rl) telRegel(som, r, grens, gezien)
  }
  const dag = t => new Date(t).toLocaleDateString('sv-SE') // local date, as --sinds was given
  let oud = null
  try { oud = JSON.parse(fs.readFileSync(uitP, 'utf8')) } catch {}
  const json = JSON.stringify(houdVoor(oud, { v: 1, gemaakt: new Date().toISOString(), voorVan: dag(grens.voorVan), sinds: dag(sinds), ...som }))
  try { fs.mkdirSync(path.dirname(uitP), { recursive: true }); fs.writeFileSync(uitP, json) } catch {}
  console.log(json)
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
