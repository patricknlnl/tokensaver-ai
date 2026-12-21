// Look-back report: what the plugin would have saved in the last days, calculated from the user's own chat logs. A calculation, not a
// measurement. Port of hooks/terugkijk.mjs: the same numbers, run inside the plugin with $ only (no Node.js). Its prices mirror geld.ts.
import type { EngineInterface } from 'claude-code'

// Mirrors hooks/geld.ts (price table and prijs).
const PRIJS: Record<string, number[]> = {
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
/** Per million tokens: [fresh input, cache read, output]; null without a price. */
export const prijs = (model: string, context: number): number[] | null => {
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
export const slaOver = (opdracht: string) => EIGEN.test(opdracht)
export const isLezen = (opdracht: string) => {
  const d = opdracht
    .split(/&&|\|\||[;\n]/)
    .map(x => x.trim().replace(/^(?:do|then|else)\s+/, '').split('|').map(y => y.trim()))
    .filter(x => LEZEN.test(x.at(-1)!) || LEZEN.test(x[0]) || !BIJZAAK.test(x[0]))
  return d.length > 0 && d.every(x => LEZEN.test(x[0]) || LEZEN.test(x.at(-1)!))
}
const knip = (x: string) => (x.length > 1000 ? `${x.slice(0, 500)} …[${x.length - 700} chars left out]… ${x.slice(-200)}` : x)
export const kort = (s: string, pad: string, lezen: boolean) => {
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
  const fouten: string[] = []
  for (let i = a; i < z && fouten.length < 8; i++) if (FOUT.test(r[i].slice(0, 600))) fouten.push(`L${i + 1} ${r[i].slice(0, 200)}`)
  const noot = `[tokensaver.ai: lines ${a + 1}-${z} of ${r.length} left out; ${hoe}]`
  uit = [...r.slice(0, a), noot, ...(fouten.length ? ['problems in the part left out:', ...fouten, '[end]'] : []), ...r.slice(z)].join('\n')
  return uit.length < s.length - 600 ? uit : s
}

type Usage = { in: number; uit: number; lees: number; schrijf: number; h1: number; m5: number }
// Mirrors kosten in hooks/geld.ts; null without a price.
const kosten = (model: string, u: Usage) => {
  const p = prijs(model, u.in + u.lees + u.schrijf)
  if (!p) return null
  return (u.in * p[0] + (u.schrijf - u.h1) * p[0] * 1.25 + u.h1 * p[0] * 2 + u.lees * p[1] + u.uit * p[2]) / 1e6
}
const PAD = 'C:/Users/x/AppData/Local/LeanMap/uit/0123456789.txt'
const MIN = 60000
const r2 = (x: number) => Math.round(x * 100) / 100
const tekst = (c: unknown): string =>
  typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => (x && typeof x.text === 'string' ? x.text : '')).join('\n') : ''

/** The biggest piece a single `$.fs.read` asks for: the engine answers at most 4 MiB. */
export const STUK = 4 * 1024 * 1024

const naarBytes = (b64: string): Uint8Array => {
  const U = Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array }
  if (U.fromBase64) return U.fromBase64(b64)
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
const samen = (a: Uint8Array, b: Uint8Array) => {
  const out = new Uint8Array(a.length + b.length)
  out.set(a, 0)
  out.set(b, a.length)
  return out
}
/**
 * The lines of a file, read in pieces of at most `stuk` bytes. A line is cut only at a newline byte, so a UTF-8 character is never
 * split; a trailing \r is taken off, as readline did. A last line without a newline is still a line.
 */
export async function* regels($: EngineInterface, f: string, grootte: number, stuk = STUK, van = 0): AsyncGenerator<string> {
  const dec = new TextDecoder('utf-8', { ignoreBOM: true })
  const lijn = (b: Uint8Array) => {
    const s = dec.decode(b)
    return s.endsWith('\r') ? s.slice(0, -1) : s
  }
  let rest: Uint8Array = new Uint8Array(0)
  // van: start further on, for the tail of a file; the first line is then a broken piece the caller must tolerate
  for (let off = van; off < grootte; off += stuk) {
    const { base64 } = (await $.fs.read(f, { as: 'bytes', offset: off, length: Math.min(stuk, grootte - off) })) as { base64: string }
    const buf = samen(rest, naarBytes(base64))
    let start = 0
    for (let i = buf.indexOf(10); i !== -1; i = buf.indexOf(10, start)) {
      yield lijn(buf.subarray(start, i))
      start = i + 1
    }
    rest = buf.slice(start)
  }
  if (rest.length) yield lijn(rest)
}

export type Bestand = { p: string; mtimeMs: number; size: number }
type Verzoek = { t: number; d: 'M' | 'S'; model: string; u: Usage }
type Lees = { reqs: Verzoek[]; res: { t: number; d: 'M' | 'S'; s: string; c: string }[]; comp: { M: number[]; S: number[] } }

// Reads one log file into events; period filter on the line timestamp. Subagent = file in a `subagents` folder or isSidechain.
export async function leesBestand($: EngineInterface, f: string, van: number, tot: number, grootte: number, stuk = STUK): Promise<Lees> {
  const sub = f.split(/[\\/]/).includes('subagents')
  const req = new Map<string, Verzoek>(), cmd = new Map<string, string>(), res: Lees['res'] = [], comp: Lees['comp'] = { M: [], S: [] }
  try {
    for await (const regel of regels($, f, grootte, stuk)) {
      let j: any
      try { j = JSON.parse(regel) } catch { continue }
      const t = Date.parse(j?.timestamp)
      if (!(t >= van && t < tot)) continue
      const d: 'M' | 'S' = sub || j.isSidechain ? 'S' : 'M'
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
        for (const b of m.content) if (b?.type === 'tool_result' && cmd.has(b.tool_use_id)) { const s = tekst(b.content); if (s.length >= 1500) res.push({ t, d, s, c: cmd.get(b.tool_use_id)! }) } // short ones are never shortened: not kept in memory
    }
  } catch {}
  const reqs = [...req.values()].sort((a, b) => a.t - b.t)
  return { reqs, res, comp }
}

// files: results of leesBestand; opt: { van, tot } in ms.
export const reken = (files: Lees[], { van, tot }: { van: number; tot: number }) => {
  const o = { kort: { n: 0, tokens: 0, usd: 0 }, warm: { n: 0, verloren: 0, usd: 0 }, model: { n: 0, usd: 0 }, alIngekort: 0, chats: 0 }
  const sonnet = prijs('claude-sonnet-5-5', 0)!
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
    let uur: boolean | null = null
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
      o.model.usd += kosten(q.model, q.u)! - kosten('claude-sonnet-5-5', q.u)!
    }
  }
  const dag = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  return {
    v: 1, gemaakt: new Date().toISOString(), van: dag(van), tot: dag(tot - 1), dagen: Math.round((tot - van) / 86400000), chats: o.chats,
    kort: { n: o.kort.n, tokens: Math.round(o.kort.tokens), usd: r2(o.kort.usd) },
    warm: { n: o.warm.n, verloren: o.warm.verloren, usd: r2(o.warm.usd) },
    model: { n: o.model.n, usd: r2(o.model.usd) },
    alIngekort: o.alIngekort,
  }
}

/** The chat logs under a folder, recursively; a link is not followed (as the script's readdir did). */
export async function bestanden($: EngineInterface, dir: string, uit: Bestand[] = []): Promise<Bestand[]> {
  let l: Awaited<ReturnType<EngineInterface['fs']['list']>>
  try { l = await $.fs.list(dir) } catch { return uit }
  for (const e of l) {
    const p = `${dir}/${e.name}`
    if (e.kind === 'dir' && !e.isLink) await bestanden($, p, uit)
    else if (e.kind === 'file' && e.name.endsWith('.jsonl')) uit.push({ p, mtimeMs: e.mtimeMs, size: e.size })
  }
  return uit
}

/**
 * The report of the last `days` days, as terugkijk.mjs writes it to `uit` (and returns it). `tot` (YYYY-MM-DD, the last day in it)
 * is the script's --tot; without it, now. `stuk` is the piece size of the reads (4 MiB at most).
 */
export async function terugkijk($: EngineInterface, { days, projecten, uit, tot: totA, stuk }: { days?: number | string; projecten: string; uit: string; tot?: string; stuk?: number }) {
  const dagen = Number(days) || 7
  const tot = totA ? Date.parse(totA + 'T00:00:00Z') + 86400000 : Date.now()
  const van = tot - dagen * 86400000
  const files: Lees[] = []
  for (const f of await bestanden($, projecten)) {
    if (f.mtimeMs < van) continue
    files.push(await leesBestand($, f.p, van, tot, f.size, stuk))
  }
  const json = JSON.stringify(reken(files, { van, tot }), null, 2)
  try { await $.fs.write(uit, json) } catch {}
  return json
}
