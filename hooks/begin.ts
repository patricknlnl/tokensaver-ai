// The start of every chat and subagent is sent again with every request. These make it smaller without taking anything away:
// the list of skills in short, names of tools grouped, instructions of a tool server together with its tools.
import { waarde } from './tabel'

const heel = (s: string) => s.replace(/\s+/g, ' ').trim()
// Sentences that limit when a skill may be used always stay.
const WACHT = /\b(?:never call|never use|only when the user|only a line|explicitly ask|do not invoke|don't invoke|not for|do not use|don't use|use only|only use|use that instead)\b/i
const zinnen = (s: string) => s.split(/(?<=[.!?])\s+/)

export const kortZin = (s: string, max: number): string => {
  if (s.length <= max + waarde<number>('KORT_ZIN_MARGE')) return s
  let u = s.slice(0, max)
  const p = Math.max(u.lastIndexOf('. '), u.lastIndexOf('; '))
  u = p > max * waarde<number>('KORT_ZIN_DEEL') ? u.slice(0, p + 1) : `${u.slice(0, Math.max(u.lastIndexOf(' '), 1)).replace(/[\s,;:(-]+$/, '').replace(/[\ud800-\udbff]$/, '')}…`

  return u
}
export const kortSkills = (t: string, max: number, wacht: number): string => {
  const d = t.split(/\n(?=- \w[\w:.-]*(?: \([\w:.-]+\))?: )/)
  if (d.length < waarde<number>('SKILLS_MIN')) return t
  const rij = d.slice(1).map(x => {
    const m = /^- (\w[\w:.-]*)((?: \([\w:.-]+\))?): ([\s\S]*)$/.exec(x) as RegExpExecArray

    return { naam: m[1] as string, bij: m[2] as string, tekst: m[3] as string }
  })
  // Text after the last skill is not part of its description.
  const laatste = rij.at(-1) as (typeof rij)[number]
  const eind = laatste.tekst.search(/\n\s*\n/)
  const staart = eind < 0 ? '' : laatste.tekst.slice(eind)
  if (eind >= 0) laatste.tekst = laatste.tekst.slice(0, eind)
  const uit: string[] = []
  for (const x of rij) {
    const s = heel(x.tekst)
    // A loose copy of a plugin's skill: the plugin's one stays.
    if (!x.naam.includes(':') && rij.some(y => y !== x && y.naam.endsWith(`:${x.naam}`) && heel(y.tekst) === s)) continue
    let u = x.naam.startsWith('tokensaver-ai:') ? s : kortZin(s, max)
    if (u !== s) {
      let n = 0
      // Whole sentences of the original that were cut, so no half one.
      for (const z of zinnen(s))
        if (!u.includes(z) && WACHT.test(z) && n + z.length <= wacht) {
          u += ` ${z.trim()}`
          n += z.length
        }
    }
    uit.push(`- ${x.naam}${x.bij}: ${u}`)
  }
  const nieuw = `${d[0] as string}\n${uit.join('\n')}${staart}`

  return nieuw.length < t.length - waarde<number>('SKILLS_WINST') ? nieuw : t
}

// mcp__server__a, mcp__server__b on lines of their own become mcp__server__{a,b}.
export const kortNamen = (t: string): string => {
  const r = t.split('\n')
  const uit: string[] = []
  let gezegd = false
  for (let i = 0; i < r.length; ) {
    const m = /^(mcp__.+?__)([\w-]+)$/.exec(r[i] as string)
    let j = i
    const l: string[] = []
    while (m && j < r.length && (r[j] as string).startsWith(m[1] as string) && /^[\w-]+$/.test((r[j] as string).slice((m[1] as string).length))) l.push((r[j++] as string).slice((m[1] as string).length))
    if (l.length < waarde<number>('MCP_MIN')) {
      uit.push(r[i++] as string)
      continue
    }
    if (!gezegd) uit.push('(mcp__x__{a,b} stands for the two tools mcp__x__a and mcp__x__b)')
    gezegd = true
    uit.push(`${(m as RegExpExecArray)[1]}{${l.join(',')}}`)
    i = j
  }
  const nieuw = uit.join('\n')

  return nieuw.length < t.length - waarde<number>('NAMEN_WINST') ? nieuw : t
}

export const schoonNaam = (s: string) => s.replace(/[^\w-]/g, '_').slice(0, 60)
// mcp__x__{a,b} in a question to ToolSearch, as the list of names now shows them.
export const langeNamen = (q: string) => q.replace(/(mcp__[\w-]+?__)\{([\w,\s-]+)\}/g, (_, v: string, l: string) => l.split(',').map(x => v + x.trim()).join(','))
// Instructions of a tool server: the beginning stays, the rest comes when its tools are loaded (and is in a file).
export const splitsMcp = (t: string, pad: (server: string) => string, isServer: (naam: string) => boolean = () => true): { tekst: string; los: Record<string, string> } => {
  // A heading inside the instructions of a server belongs to that server.
  const d: string[] = []
  for (const x of t.split(/\n(?=## \S[^\n]*\n)/)) {
    if (d.length && !isServer(/^## (\S[^\n]*)/.exec(x)?.[1] ?? '')) d.push(`${d.pop() as string}\n${x}`)
    else d.push(x)
  }
  const los: Record<string, string> = {}
  const uit = d.map(x => {
    const m = /^## (\S[^\n]{0,80})\n([\s\S]*)$/.exec(x)
    if (!m || (m[2] as string).length < waarde<number>('MCP_KOP_MIN')) return x
    const server = m[1] as string
    los[server] = (m[2] as string).trim()

    return `## ${server}\n${kortZin(heel(m[2] as string), waarde<number>('MCP_KOP_TEKENS'))}\n(The rest of these instructions comes when you load this server's tools with ToolSearch; also in ${pad(server)})\n`
  })
  const tekst = uit.join('\n')

  return Object.keys(los).length && tekst.length < t.length - waarde<number>('MCP_WINST') ? { tekst, los } : { tekst: t, los: {} }
}

// Skills used before a summary: the beginning of each stays, the rest is in a file.
export const kortGebruikt = (t: string, pad: (naam: string) => string, min = waarde<number>('GEBRUIKT_MIN'), kop = waarde<number>('GEBRUIKT_KOP')): { tekst: string; los: Record<string, string> } => {
  const los: Record<string, string> = {}
  const uit = t.split(/\n(?=### Skill: \S)/).map(x => {
    const m = /^### Skill: (\S[^\n]{0,80})\n/.exec(x)
    if (!m || x.length < min) return x
    const naam = m[1] as string
    los[naam] = x
    const k = x.lastIndexOf('\n\n', kop)

    return `${x.slice(0, k > Math.min(waarde<number>('GEBRUIKT_KNIP'), kop / 2) ? k : kop)}\n\n[the rest of this skill: ${pad(naam)} ; read it before you work with this skill again]\n`
  })

  return Object.keys(los).length ? { tekst: uit.join('\n'), los } : { tekst: t, los }
}

// Parts of the PowerShell tool's text that only explain the language itself.
const WEG = [/^Before executing the command, /, /^PowerShell Syntax Notes:/, /^Unix commands that DO NOT exist/]
export const kortPowerShell = (t: string): string => {
  if (t.length < waarde<number>('PS_MIN')) return t
  const d = t.split(/\n\n(?=[A-Z][^\n]{3,200}:(?:\n|$))/)
  const uit: string[] = []
  for (const x of d) if (!WEG.some(w => w.test(x))) uit.push(x)
  const nieuw = uit.join('\n\n').replace(/\n +- Avoid unnecessary `Start-Sleep` commands:(?:\n {4,}- [^\n]*)+/, '\n  - Avoid unnecessary `Start-Sleep`; long commands with `run_in_background`, without polling.')

  return nieuw.length < t.length - waarde<number>('PS_WINST') ? nieuw : t
}

// Never of use in a subagent: they belong to the conversation with the user. Agent too: in 4 days none of 358 subagents started one of its own (2 Dec 2026), and its description is a tenth of their start.
const HOOFD = /^(?:Agent|SendUserFile|mcp__ccd_turn__(?:update_plan|wrap_up)|mcp__ccd_session__(?:mark_chapter|dismiss_task|hand_off_to_session|read_widget_context))$/
export const alleenHoofd = (tool: string) => HOOFD.test(tool)

// Agents of one kind that start together each write the same beginning to the cache; the others wait until the first has done so.
export const wachtTijd = (vorige: Map<string, { eerste: number; laatst: number }>, soort: string, nu: number): number => {
  const v = vorige.get(soort)
  if (!v || nu - v.laatst > waarde<number>('AGENT_RESET_MS')) {
    vorige.set(soort, { eerste: nu, laatst: nu })

    return 0
  }
  v.laatst = nu

  const wacht = waarde<number>('AGENT_WACHT_MS')

  return Math.max(0, Math.min(wacht, v.eerste + wacht - nu))
}

// Is this a moment to send a shorter tool list? The main chat's cache lives an hour; right after compacting there is little to write anew.
export const goedkoop = (nu: number, laatst: number, tokens: number | undefined, gecompact: boolean) =>
  koud(nu, laatst) || (gecompact && tokens !== undefined && tokens < waarde<number>('GOEDKOOP_TOKENS'))
/** The main chat's cache lives an hour: after this long without a request it is gone. */
export const koud = (nu: number, laatst: number) => laatst > 0 && nu - laatst > waarde<number>('KOUD_MS')
/** Under this many tokens in the chat there is too little old thinking to drop. */
export const DENK_MIN = waarde<number>('DENK_MIN')
/** The short tail one tool description gets or loses, so that the engine sends the chat anew without the earlier thinking. */
export const DENK_STAART = '\n(tokensaver.ai)'
