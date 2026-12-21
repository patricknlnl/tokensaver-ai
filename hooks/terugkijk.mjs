// Look-back report: what the plugin would have saved in the last days, calculated from the user's own chat logs.
// A calculation, not a measurement. node hooks/terugkijk.mjs [days=7] [--tot YYYY-MM-DD] [--uit <path>] [--projecten <dir>]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

// Mirrors hooks/geld.ts (price table and prijs).
const PRIJS = {
  'claude-fable-5-2': [8, 0.2, 40],
  'claude-mythos-5-2': [8, 0.2, 40],
  'claude-fable-5-1': [10, 0.25, 50],
  'claude-mythos-5-1': [10, 0.25, 50],
  'claude-fable-5': [10, 1, 50],
  'claude-mythos-5': [10, 1, 50],
  'claude-opus-5-5': [4, 0.2, 20],
  'claude-opus-5-6': [4, 0.2, 20],
  'claude-opus-5': [5, 0.5, 25],
  'claude-opus-4-8': [5, 0.5, 25],
  'claude-opus-4-7': [5, 0.5, 25],
  'claude-opus-4-6': [5, 0.5, 25],
  'claude-opus-4-5': [5, 0.5, 25],
  'claude-opus-4': [15, 1.5, 75],
  'claude-sonnet-5-5': [2, 0.1, 10],
  'claude-sonnet-5-6': [2, 0.1, 10],
  'claude-sonnet-5': [2, 0.2, 10],
  'claude-sonnet-4': [3, 0.3, 15],
  'claude-haiku-4-5': [1, 0.1, 5],
}
export const prijs = (model, context) => {
  if (model.startsWith('claude-haiku-5-5')) return context > 100_000 ? [0.5, 0.05, 2.5] : [0.1, 0.01, 0.5]
  const k = Object.keys(PRIJS).filter(x => model.startsWith(x)).sort((a, b) => b.length - a.length)[0]
  return k ? PRIJS[k] : null
}

// Mirrors hooks/kort.ts (slaOver, isLezen, kort and what they need).
const FOUT = /\b(error|fatal|exception|traceback|critical|panic|failed|failure|warn(?:ing)?|fout|mislukt)\b/i
const EIGEN = /(?:lean|b|kaart)\.mjs|LeanMap|#full\b/
const LEZEN = /^(?:sed -n|head|tail|cat(?!\s*>)|type|Get-Content|gc|git (?:-C \S+ )?(?:diff|show|blame|log))\b/
const BIJZAAK = /^(?:cd|echo|printf|mkdir|export|set|ls|wc|pwd|for|done|fi|if|then|else|do|true|[A-Za-z_]\w*=\S*)\b|^[A-Za-z_$][\w:]*\s*=|^#|^$/
export const GRENS = 8000
export const slaOver = opdracht => EIGEN.test(opdracht)
export const isLezen = opdracht => {
  const d = opdracht
    .split(/&&|\|\||[;\n]/)
    .map(x => x.trim().replace(/^(?:do|then|else)\s+/, '').split('|').map(y => y.trim()))
    .filter(x => LEZEN.test(x.at(-1)) || LEZEN.test(x[0]) || !BIJZAAK.test(x[0]))
  return d.length > 0 && d.every(x => LEZEN.test(x[0]) || LEZEN.test(x.at(-1)))
}
const knip = x => (x.length > 1000 ? `${x.slice(0, 500)} …[${x.length - 700} chars left out]… ${x.slice(-200)}` : x)
export const kort = (s, pad, lezen) => {
  const r = s.split('\n').map(knip)
  let uit = r.join('\n')
  const hoe = `whole output: ${pad} (kaart ${pad} find <word> or lines <a-b>; or, only if you need all of it, run the same command again ending with #full)`
  if (lezen || uit.length <= GRENS) return uit.length < s.length - 600 ? `${uit}\n[tokensaver.ai: long lines cut; ${hoe}]` : s
  let a = 0
  let n = 0
  while (a < r.length && n + r[a].length < 4500) n += r[a++].length + 1
  let z = r.length
  n = 0
  while (z > a && n + r[z - 1].length < 2200) n += r[--z].length + 1
  const fouten = []
  for (let i = a; i < z && fouten.length < 8; i++) if (FOUT.test(r[i].slice(0, 600))) fouten.push(`L${i + 1} ${r[i].slice(0, 200)}`)
  const noot = `[tokensaver.ai: lines ${a + 1}-${z} of ${r.length} left out; ${hoe}]`
  uit = [...r.slice(0, a), noot, ...(fouten.length ? ['problems in the part left out:', ...fouten, '[end]'] : []), ...r.slice(z)].join('\n')
  return uit.length < s.length - 600 ? uit : s
}

// Mirrors kosten in hooks/geld.ts; null without a price.
const kosten = (model, u) => {
  const p = prijs(model, u.in + u.lees + u.schrijf)
  if (!p) return null
  return (u.in * p[0] + (u.schrijf - u.h1) * p[0] * 1.25 + u.h1 * p[0] * 2 + u.lees * p[1] + u.uit * p[2]) / 1e6
}
const PAD = 'C:/Users/x/AppData/Local/LeanMap/uit/0123456789.txt'
const MIN = 60000
const r2 = x => Math.round(x * 100) / 100
const tekst = c => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => (x && typeof x.text === 'string' ? x.text : '')).join('\n') : '')

// Reads one log file into events; period filter on the line timestamp. Subagent = file in a `subagents` folder or isSidechain.
export const leesBestand = async (f, van, tot) => {
  const sub = f.split(/[\\/]/).includes('subagents')
  const req = new Map(), cmd = new Map(), res = [], comp = { M: [], S: [] }
  let alIn = 0
  try {
    const rl = readline.createInterface({ input: fs.createReadStream(f), crlfDelay: Infinity })
    for await (const regel of rl) {
      let j
      try { j = JSON.parse(regel) } catch { continue }
      const t = Date.parse(j?.timestamp)
      if (!(t >= van && t < tot)) continue
      const d = sub || j.isSidechain ? 'S' : 'M'
      const m = j.message
      if (j.type === 'system' && j.subtype === 'compact_boundary') comp[d].push(t)
      else if (j.type === 'assistant' && m?.usage && m.model) {
        const u = m.usage, c = u.cache_creation ?? {}
        req.set(`${d}:${m.id ?? j.requestId ?? regel.length + ':' + t}`, {
          t, d, model: m.model,
          u: { in: u.input_tokens || 0, uit: u.output_tokens || 0, lees: u.cache_read_input_tokens || 0, schrijf: u.cache_creation_input_tokens || 0, h1: c.ephemeral_1h_input_tokens || 0, m5: c.ephemeral_5m_input_tokens || 0 },
        })
        if (Array.isArray(m.content)) for (const b of m.content) if (b?.type === 'tool_use' && (b.name === 'Bash' || b.name === 'PowerShell')) cmd.set(b.id, String(b.input?.command ?? ''))
      } else if (j.type === 'user' && Array.isArray(m?.content))
        for (const b of m.content) if (b?.type === 'tool_result' && cmd.has(b.tool_use_id)) { const s = tekst(b.content); if (s.length >= 1500) res.push({ t, d, s, c: cmd.get(b.tool_use_id) }) } // short ones are never shortened: not kept in memory
    }
  } catch {}
  const reqs = [...req.values()].sort((a, b) => a.t - b.t)
  return { reqs, res, comp, alIn }
}

// files: results of leesBestand; opt: { van, tot } in ms.
export const reken = (files, { van, tot }) => {
  const o = { kort: { n: 0, tokens: 0, usd: 0 }, warm: { n: 0, verloren: 0, usd: 0 }, model: { n: 0, usd: 0 }, alIngekort: 0, chats: 0 }
  const sonnet = prijs('claude-sonnet-5-5', 0)
  for (const f of files) {
    if (f.reqs.length) o.chats++
    // 1: shortened shell outputs
    for (const r of f.res) {
      const s = r.s
      if (s.length < 1500) continue
      if (s.includes('[tokensaver.ai:')) { o.alIngekort++; continue }
      if (slaOver(r.c.replace(/\s*#full\s*$/, ''))) continue
      const t = kort(s, PAD, isLezen(r.c))
      if (t === s) continue
      const w = Math.ceil(s.length / 2.05) - Math.ceil(t.length / 2.05)
      o.kort.n++; o.kort.tokens += w
      const th = f.reqs.filter(q => q.d === r.d)
      const cut = f.comp[r.d].find(c => c > r.t) ?? Infinity
      const volg = th.filter(q => q.t > r.t && q.t < cut)
      const q0 = volg[0]
      if (!q0) continue
      const p0 = prijs(q0.model, q0.u.in + q0.u.lees + q0.u.schrijf)
      if (p0) {
        const uur = q0.u.h1 || q0.u.m5 ? q0.u.h1 >= q0.u.m5 : r.d === 'M'
        o.kort.usd += (w * p0[0] * (uur ? 2 : 1.25)) / 1e6
      }
      for (const q of volg.slice(1)) {
        const p = prijs(q.model, q.u.in + q.u.lees + q.u.schrijf)
        if (p) o.kort.usd += (w * p[1]) / 1e6
      }
    }
    // 2: warm through a pause (main chat)
    const M = f.reqs.filter(q => q.d === 'M')
    let uur = null
    for (let i = 0; i < M.length; i++) {
      const A = M[i], B = M[i + 1]
      if (A.u.schrijf > 0) uur = A.u.h1 > 0 && A.u.m5 === 0
      const ctx = A.u.in + A.u.lees + A.u.schrijf + A.u.uit
      if (ctx < 30000 || uur !== true) continue
      const p = prijs(A.model, A.u.in + A.u.lees + A.u.schrijf)
      if (!p) continue
      const lees = (ctx * p[1]) / 1e6
      if (!B) {
        if (tot - A.t > 60 * MIN) { o.warm.verloren++; o.warm.usd -= 2 * lees }
        continue
      }
      const gap = (B.t - A.t) / MIN
      if (gap <= 60) continue
      if (gap > 170) { o.warm.verloren++; o.warm.usd -= 2 * lees; continue }
      const bin = B.u.in + B.u.lees + B.u.schrijf
      const pb = prijs(B.model, bin)
      if (!pb || B.u.schrijf < 0.5 * bin) continue
      o.warm.n++
      o.warm.usd += (B.u.schrijf * (2 * pb[0] - pb[1])) / 1e6 - (gap <= 115 ? 1 : 2) * lees
    }
    // 3: subagents on a dearer model than Sonnet
    for (const q of f.reqs) {
      if (q.d !== 'S') continue
      const p = prijs(q.model, q.u.in + q.u.lees + q.u.schrijf)
      if (!p || !(p[0] > sonnet[0])) continue
      o.model.n++
      o.model.usd += kosten(q.model, q.u) - kosten('claude-sonnet-5-5', q.u)
    }
  }
  const dag = ms => new Date(ms).toISOString().slice(0, 10)
  return {
    v: 1, gemaakt: new Date().toISOString(), van: dag(van), tot: dag(tot - 1), dagen: Math.round((tot - van) / 86400000), chats: o.chats,
    kort: { n: o.kort.n, tokens: Math.round(o.kort.tokens), usd: r2(o.kort.usd) },
    warm: { n: o.warm.n, verloren: o.warm.verloren, usd: r2(o.warm.usd) },
    model: { n: o.model.n, usd: r2(o.model.usd) },
    alIngekort: o.alIngekort,
  }
}

const loop = (dir, uit) => {
  let l
  try { l = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of l) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) loop(p, uit)
    else if (e.name.endsWith('.jsonl')) uit.push(p)
  }
}

const main = async () => {
  const a = process.argv.slice(2)
  const arg = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined }
  const dagen = Number(a.find((x, i) => /^\d+$/.test(x) && !a[i - 1]?.startsWith('--'))) || 7
  const totA = arg('--tot')
  const tot = totA ? Date.parse(totA + 'T00:00:00Z') + 86400000 : Date.now()
  const van = tot - dagen * 86400000
  const dir = arg('--projecten') ?? path.join(os.homedir(), '.claude', 'projects')
  const uitP = arg('--uit') ?? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'LeanMap', 'terugkijk.json')
  const lijst = []
  loop(dir, lijst)
  const files = []
  for (const f of lijst) {
    try { if (fs.statSync(f).mtimeMs < van) continue } catch { continue }
    files.push(await leesBestand(f, van, tot))
  }
  const json = JSON.stringify(reken(files, { van, tot }), null, 2)
  try { fs.mkdirSync(path.dirname(uitP), { recursive: true }); fs.writeFileSync(uitP, json) } catch {}
  console.log(json)
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
