// Shortens long command output. The caller keeps the whole text in a file and names it in the note.
import { waarde } from './tabel'

const FOUT = /\b(error|fatal|exception|traceback|critical|panic|failed|failure|warn(?:ing)?|fout|mislukt)\b/i
const EIGEN = /(?:lean|b|kaart)\.mjs|LeanMap|#full\b/
const LEZEN = /^(?:sed -n|head|tail|cat(?!\s*>)|type|Get-Content|gc|git (?:-C \S+ )?(?:diff|show|blame|log))\b/
const BIJZAAK = /^(?:cd|echo|printf|mkdir|export|set|ls|wc|pwd|for|done|fi|if|then|else|do|true|[A-Za-z_]\w*=\S*)\b|^[A-Za-z_$][\w:]*\s*=|^#|^$/

export const GRENS = waarde<number>('GRENS')
// Tools measured as rarely used (0 to 13 of 53 chats) with a long description.
const LUI = /^(?:Artifact|Workflow|ScheduleWakeup|ReportFindings|ListAgents|SearchPlugins|SuggestPluginInstall|SuggestSkills|mcp__(?:Claude_Browser|visualize|terminal|[0-9a-f]{8}-[0-9a-f-]{27})__\w+|mcp__ccd_session__(?:mark_chapter|dismiss_task|hand_off_to_session|read_widget_context))$/
export const isLui = (tool: string) => LUI.test(tool)
export const slaOver = (opdracht: string) => EIGEN.test(opdracht)
// Reading = every real part of the command shows a chosen part of a file; one other program among them and the output may be shortened.
export const isLezen = (opdracht: string) => {
  const d = opdracht
    .split(/&&|\|\||[;\n]/)
    .map(x => x.trim().replace(/^(?:do|then|else)\s+/, '').split('|').map(y => y.trim()))
    .filter(x => LEZEN.test(x.at(-1) as string) || LEZEN.test(x[0] as string) || !BIJZAAK.test(x[0] as string))

  return d.length > 0 && d.every(x => LEZEN.test(x[0] as string) || LEZEN.test(x.at(-1) as string))
}

const knip = (x: string) => {
  const kop = waarde<number>('KNIP_KOP')
  const staart = waarde<number>('KNIP_STAART')

  return x.length > waarde<number>('KNIP_VANAF') ? `${x.slice(0, kop)} …[${x.length - kop - staart} chars left out]… ${x.slice(-staart)}` : x
}

// lezen: the command shows a chosen part of a file, so only very long lines are cut, never whole lines.
export const kort = (s: string, pad: string, lezen: boolean): string => {
  const r = s.split('\n').map(knip)
  let uit = r.join('\n')
  const hoe = `whole output: ${pad} (kaart ${pad} find <word> or lines <a-b>; or, only if you need all of it, run the same command again ending with #full)`
  const winst = waarde<number>('KORT_WINST')
  if (lezen || uit.length <= waarde<number>('GRENS')) return uit.length < s.length - winst ? `${uit}\n[tokensaver.ai: long lines cut; ${hoe}]` : s

  const kopMax = waarde<number>('KORT_KOP')
  const staartMax = waarde<number>('KORT_STAART')
  let a = 0
  let n = 0
  while (a < r.length && n + (r[a] as string).length < kopMax) n += (r[a++] as string).length + 1
  let z = r.length
  n = 0
  while (z > a && n + (r[z - 1] as string).length < staartMax) n += (r[--z] as string).length + 1
  const fouten: string[] = []
  const aantal = waarde<number>('FOUT_AANTAL')
  const kijk = waarde<number>('FOUT_KIJK')
  const toon = waarde<number>('FOUT_TOON')
  for (let i = a; i < z && fouten.length < aantal; i++) {
    const x = r[i] as string
    if (FOUT.test(x.slice(0, kijk))) fouten.push(`L${i + 1} ${x.slice(0, toon)}`)
  }
  const noot = `[tokensaver.ai: lines ${a + 1}-${z} of ${r.length} left out; ${hoe}]`
  uit = [...r.slice(0, a), noot, ...(fouten.length ? ['problems in the part left out:', ...fouten, '[end]'] : []), ...r.slice(z)].join('\n')

  return uit.length < s.length - winst ? uit : s
}
