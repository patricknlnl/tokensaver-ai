// Chats that work together: the linked pairs and the line a linked chat gets when the other one grew.
import type { EngineInterface } from 'claude-code'
import { chatMappen, sessieNaam } from './deel'
import type { Deelchat } from './deel'
import { huisVan, map } from './map'

// the marker: the id of the other chat, and its title (optional, at most 80 characters, no ] or newline)
export const KOPPEL_MERK = /\[tokensaver-link:([\w-]{1,40})(?:\|([^\]\r\n]{1,80}))?\]/
// LeanMap/koppels.json: the linked pairs of chats (a, b), with the file paths and the sizes last seen by each side
async function koppelPad($: EngineInterface) {
  return `${await map($)}/LeanMap/koppels.json`
}
async function groote($: EngineInterface, pad: string) {
  return (await $.fs.stat(pad).then(s => (s as { size?: number }).size ?? 0, () => -1))
}
// the file of a chat, looked up in the chat folders; '' when it is not there
async function chatPad($: EngineInterface, id: string): Promise<string> {
  const huis = await huisVan($)
  const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? ''
  for (const m of chatMappen(cfg, huis)) {
    for (const d of (await $.fs.list(m).catch(() => [])) as { name: string; kind: string }[]) {
      if (d.kind !== 'dir') continue
      const pad = `${m}/${d.name}/${id}.jsonl`
      if ((await groote($, pad)) >= 0) return pad
    }
  }
  return ''
}
type Koppel = { a: string; b: string; pa: string; pb: string; seenA: number; seenB: number; t?: string }
// The link of the share tab (deel-koppel). A request with the marker saves the pair; then, at each prompt, a linked chat that grew
// since last seen adds one line of context. Never fails the prompt.
export async function koppelIn<E extends { text: string; context?: string[] }>($: EngineInterface, e: E): Promise<E> {
  try {
    const me = (await $.session.id().catch(() => '')).replace(/[^\w-]/g, '').slice(0, 40)
    if (!me) return e
    const pad = await koppelPad($)
    const raw = await $.fs.read(pad).catch(() => '')
    let pairs: Koppel[] = []
    try {
      pairs = ((JSON.parse(raw || '{}') as { pairs?: Koppel[] }).pairs ?? []).slice(-20)
    } catch {
      pairs = []
    }
    let veranderd = false
    const merk = KOPPEL_MERK.exec(e.text ?? '')
    if (merk && merk[1] !== me && !pairs.some(p => (p.a === me && p.b === merk[1]) || (p.a === merk[1] && p.b === me))) {
      const b = merk[1]!
      const pa = await chatPad($, me)
      const pb = await chatPad($, b)
      pairs.push({ a: me, b, pa, pb, seenA: Math.max(0, await groote($, pb)), seenB: Math.max(0, await groote($, pa)), t: merk[2] })
      pairs = pairs.slice(-20)
      veranderd = true
    }
    const regels: string[] = []
    for (const p of pairs) {
      if (p.a !== me && p.b !== me) continue
      const ik = p.a === me
      const partner = ik ? p.b : p.a
      let partnerPad = ik ? p.pb : p.pa
      if (!partnerPad) {
        // a new chat may not have its file yet at the first prompt: look it up again later
        partnerPad = await chatPad($, partner)
        if (!partnerPad) continue
        if (ik) p.pb = partnerPad
        else p.pa = partnerPad
        veranderd = true
      }
      const nu = await groote($, partnerPad)
      const gezien = ik ? p.seenA : p.seenB
      if (nu > gezien) {
        regels.push(`Linked chat ${partner.slice(0, 8)} (the user's other account) went on since you last saw it: read its new turns with the kaart skill on ${partnerPad} before you continue.`)
        if (ik) p.seenA = nu
        else p.seenB = nu
        veranderd = true
      }
    }
    if (veranderd) await $.fs.write(pad, JSON.stringify({ pairs })).catch(() => undefined)
    return regels.length ? { ...e, context: [...(e.context ?? []), ...regels] } : e
  } catch {
    return e
  }
}
export const koppelRegel = (c: Deelchat) => {
  const titel = (c.titel || c.id8).replace(/[\]\r\n]/g, '').slice(0, 80)
  return `Link this chat with the other one: [tokensaver-link:${sessieNaam(c.pad)}|${titel}] (file ${c.pad}).`
}
// the linked pairs as they are on disk, read once per draw of the chat list (none when unreadable)
export async function leesKoppels($: EngineInterface): Promise<Koppel[]> {
  try {
    const j = JSON.parse(await $.fs.read(await koppelPad($))) as { pairs?: Koppel[] }
    return Array.isArray(j?.pairs) ? j.pairs : []
  } catch {
    return []
  }
}
