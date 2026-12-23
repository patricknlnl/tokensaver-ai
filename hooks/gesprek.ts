// The short summary, with the whole conversation in a file that can be searched.
import type { EngineInterface } from 'claude-code'
import { logRegel } from './dagboek'
import { chatId, map, meldVeilig } from './map'
import { uitVoor } from './open'
import { waarde } from './tabel'
import { ZOEK_NAAM, ZOEK_SCHEMA, ZOEK_TEKST, bronChat, gesprekBlokken, heeftVerwijzing, leesKortSamen, metVerwijzing, voegErbij } from './terugzoek'
import type { Bericht } from './terugzoek'

// Shared with other files: read and set as gesprekStaat.<name>.
export const gesprekStaat = {
  // terugzoek.ts (on: KS_STAND): a short summary, and the whole conversation in a file that the model searches with a tool.
  zoekHier: false, // the search tool is registered in this process: without it a short summary would lose what it leaves out
}

export const vooraf = new Set<string>() // chats whose short summary was made ahead of time (its lessons are written) and waits for the compaction that uses it
export async function leesKort($: EngineInterface) {
  return !(await uitVoor($, 'begin')) && leesKortSamen(await $.fs.read(`${await map($)}/LeanMap/kortsamen`).catch(() => ''))
}
export async function gesprekMap($: EngineInterface) {
  return `${(await map($)).replaceAll('\\', '/')}/LeanMap/gesprek`
}
export async function zetZoek($: EngineInterface) {
  if (gesprekStaat.zoekHier || !(await leesKort($))) return
  await $.tool.register({ name: ZOEK_NAAM, description: ZOEK_TEKST, inputSchema: ZOEK_SCHEMA, isReadOnly: true, isDeferred: false })
  gesprekStaat.zoekHier = true
}
// The conversation goes to its file; the summary gets its line only when the summarizer did not write it (zelf 0): a changed summary shows in the chat.
export async function samenZoekbaar<T extends { skip?: unknown }>($: EngineInterface, e: { trigger: string; messages: readonly unknown[] }, r: T): Promise<T> {
  if (r.skip !== undefined || e.trigger === 'precompute') return r
  try {
    const oud = r as unknown as { messages?: { role: string; text: string }[] }
    const chat = await chatId($)
    const nieuw = oud.messages ? metVerwijzing(oud.messages, chat) : null
    if (nieuw === null) {
      await logRegel($, { k: 'kortsamen', wat: 'geen samenvatting' })

      return r
    }
    const m = await gesprekMap($)
    const rij = e.messages as readonly Bericht[]
    const pad = `${m}/${chat}.txt`
    const bron = bronChat(rij) // a forked chat goes on with the file of the chat it came from
    const was = await $.fs.read(pad).catch(() => (bron !== '' && bron !== chat ? $.fs.read(`${m}/${bron}.txt`).catch(() => '') : ''))
    const heel = voegErbij(was, gesprekBlokken(rij))
    const samen = oud.messages?.find(b => b.role === 'user' && b.text !== '')?.text ?? ''
    await $.fs.write(pad, heel)
    await logRegel($, { k: 'kortsamen', wat: 'gemaakt', was: was.length, nu: heel.length, samenvatting: samen.length, zelf: heeftVerwijzing(samen, chat) ? 1 : 0 })
    const grens = (await $.clock.now()) - waarde<number>('KS_DAGEN') * 86_400_000
    for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && x.name.endsWith('.txt') && x.mtimeMs < grens) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)

    return { ...r, messages: nieuw }
  } catch (f) {
    meldVeilig($, 'fout', 'kortsamen', 'samenvatten', f instanceof Error ? f.message : String(f))

    return r
  }
}
