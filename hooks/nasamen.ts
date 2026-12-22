// What comes back after a compaction (measured 22 Dec 2026, toernooi/venster/naverzoek.py: 43k new tokens, of which the summary is 6k).
// LeanMap/nasamen: 0 off, 1 the engine's lists much shorter (standard since 0.61.34: NA_STAND), 2 long kept tool results too (trial, only by hand).
// The whole text is always in a file.
import { kortSkills, kortZin } from './begin'
import { waarde } from './tabel'

export const leesNaSamen = (s: string): 0 | 1 | 2 => {
  const n = /^[012]$/.test(s.trim()) ? Number(s.trim()) : waarde<number>('NA_STAND')

  return n === 1 || n === 2 ? n : 0
}
const heel = (s: string) => s.replace(/\s+/g, ' ').trim()

/** The list of skills: every name stays, with a few words and the sentences that limit its use. */
export const krapSkills = (t: string, pad: string): string => {
  const k = kortSkills(t, waarde<number>('NA_SKILLS_MAX'), waarde<number>('NA_SKILLS_WACHT'))

  return k === t ? t : `${k}\n(Shortened after compaction; the whole descriptions are in ${pad} ; look there when you doubt which skill fits.)`
}

/** The list of agent types: every name stays, with a few words; what stands around the list stays too. */
export const krapHulp = (t: string, pad: string): string => {
  const d = t.split(/\n(?=- [\w:.-]+: )/)
  if (d.length < 2) return t
  const laatste = d.at(-1) as string
  const eind = laatste.search(/\n\s*\n/)
  const staart = eind < 0 ? '' : laatste.slice(eind)
  if (eind >= 0) d[d.length - 1] = laatste.slice(0, eind)
  const uit = d.slice(1).map(x => {
    const m = /^- ([\w:.-]+): ([\s\S]*)$/.exec(x) as RegExpExecArray

    return `- ${m[1]}: ${kortZin(heel(m[2] as string), waarde<number>('NA_HULP_MAX'))}`
  })
  const nieuw = `${d[0]}\n${uit.join('\n')}\n(Shortened after compaction; the whole descriptions are in ${pad})${staart}`

  return nieuw.length < t.length - waarde<number>('NA_WINST') ? nieuw : t
}

type Uitslag = { tool_use_id: string; text: string; isError: boolean; result?: unknown }
export type Rij = { role: string; text: string; toolUses: readonly unknown[]; toolResults?: readonly Uitslag[]; handle?: string }
/**
 * Long results of tools in the messages the engine kept: start and end stay, the whole is in a file. Only a message that holds nothing but
 * tool results as text is rebuilt (without `handle`); one with an error, an image (no text) or words of the person stays the engine's own, and so does one the model has not answered yet.
 */
export const krapUitslagen = (rij: readonly Rij[], pad: (id: string) => string): { rij: Rij[]; los: Record<string, string>; weg: number } => {
  const los: Record<string, string> = {}
  let weg = 0
  const max = waarde<number>('NA_UITSLAG_MAX')
  const kop = waarde<number>('NA_UITSLAG_KOP')
  const staart = waarde<number>('NA_UITSLAG_STAART')
  // a result nobody answered yet stays whole: shortened, the model just ran the same command again (measured 22 Dec 2026)
  const gezien = rij.map(b => b.role).lastIndexOf('assistant')
  const uit = rij.map((b, i) => {
    const u = b.toolResults
    if (i > gezien || b.role !== 'user' || b.text !== '' || !u?.length || u.some(x => x.isError || x.text === '') || !u.some(x => x.text.length > max)) return b
    const nieuw = u.map(x => {
      if (x.text.length <= max) return { tool_use_id: x.tool_use_id, text: x.text, isError: false }
      const p = pad(x.tool_use_id)
      const text = `${x.text.slice(0, kop)}\n[tokensaver.ai: ${x.text.length - kop - staart} characters left out after compaction; whole output: ${p}]\n${x.text.slice(-staart)}`
      los[p] = x.text
      weg += x.text.length - text.length

      return { tool_use_id: x.tool_use_id, text, isError: false }
    })

    return { role: b.role, text: '', toolUses: [], toolResults: nieuw }
  })

  return { rij: uit, los, weg }
}
