// The chats on this computer for the share tab: the list, what is picked, and the merges done before.
import type { EngineInterface } from 'claude-code'
import { logRegel } from './dagboek'
import {
  AANTAL, ANDER_AANTAL, appAccount, appChatIds, appMappen, chatMappen, datum as chatDatum, id8, isAnderAccount, naamUit, nieuwsteChats, sessieNaam,
  titelUit,
} from './deel'
import type { Deelchat, Samenvoeging } from './deel'
import { huisVan, map, meldVeilig } from './map'
import { zetPaneel } from './paneelstand'
import { bestanden, regels } from './terugkijk'

/** Sixteen at a time, in order: one after the other took seconds with 200 chats. */
const samenDoen = async <A, B>(l: readonly A[], f: (a: A) => Promise<B>): Promise<B[]> => {
  const uit: B[] = []
  for (let i = 0; i < l.length; i += 16) uit.push(...(await Promise.all(l.slice(i, i + 16).map(f))))

  return uit
}
const DEEL_HOUD_MS = 120_000
export const DEEL_KORT = 8
const DEEL_APP_KOP = 2048
const DEEL_KOP = 256 * 1024
// the chats picked on the share tab (ids of the first 8 characters); kept while the process runs, nothing written
export const deelKeuze = new Set<string>()

// Shared with other files: read and set as chatlijstStaat.<name>.
export const chatlijstStaat = {
  // The chat list of the tab, kept between clicks (see the tab), and whether all of it is shown.
  deelLijst: null as { t: number; chats: Deelchat[]; accs: string[] } | null,
  deelMeer: false,
  // the search in the chat list (Share chats): a piece of the name, '' for none; it filters the chats already read (up to ANDER_AANTAL of the other account)
  deelZoek: '',
  // the take-over of one chat of the other account: its follow-up question (where to continue), then the choice of a chat of this account
  deelNeem: null as { chat: Deelchat; stap: 'vraag' | 'samen' } | null,
  // the tick "Let the chats work together from then on": when on, the request put ready carries a link marker to the other chat
  deelKoppel: false,
  deelBezig: null as Promise<void> | null,
}

/** The chat list of the share tab, read from disk into deelLijst. */
async function haalDeelLijst($: EngineInterface) {
  const begonnen = Date.now()
  const alle: Awaited<ReturnType<typeof bestanden>> = []
  // Only projects/<folder>/<chat>.jsonl: the folders under it hold the logs of subagents, ten times as many files, and none of them is in this list.
  for (const m of chatMappen((await $.env.get('CLAUDE_CONFIG_DIR')) ?? '', await huisVan($)))
    await samenDoen((await $.fs.list(m).catch(() => [])).filter(x => x.kind === 'dir' && !x.isLink), async d => {
      for (const x of await $.fs.list(`${m}/${d.name}`).catch(() => [])) if (x.kind === 'file' && x.name.endsWith('.jsonl')) alle.push({ p: `${m}/${d.name}/${x.name}`, mtimeMs: x.mtimeMs, size: x.size })
    })
  // which account each chat is of, from the desktop app's own list: only the chat ids at the start of each file are read
  const huis = await huisVan($)
  const huidig = await $.session.id().catch(() => '')
  const perChat = new Map<string, string>()
  const accs = new Set<string>() // the account folders the app's list has
  const appNamen = (await $.fs.list(`${huis}/AppData/Local/Claude-Data`).catch(() => [])).filter(x => x.kind === 'dir').map(x => x.name)
  for (const root of appMappen(huis, appNamen)) {
    const map = async (d: string) => (await $.fs.list(d).catch(() => [])) as { name: string; kind: string; size?: number }[]
    for (const acc of await map(root)) {
      if (acc.kind !== 'dir') continue
      for (const org of await map(`${root}/${acc.name}`)) {
        if (org.kind !== 'dir') continue
        await samenDoen(await map(`${root}/${acc.name}/${org.name}`), async f => {
          const pad = `${root}/${acc.name}/${org.name}/${f.name}`
          const naam = appAccount(root, pad)
          if (!naam) return
          accs.add(naam)
          const begin: string[] = []
          try {
            for await (const r of regels($, pad, Math.min(f.size ?? DEEL_APP_KOP, DEEL_APP_KOP))) begin.push(r)
          } catch {}
          for (const id of appChatIds(begin.join('\n'))) perChat.set(id, acc.name)
        })
      }
    }
  }
  const chats: Deelchat[] = []
  // the newest chats of the other account are always in the list (up to ANDER_AANTAL), also when this account has the 20 newest of all
  const vanAnder = (k: { p: string }) => isAnderAccount(perChat, sessieNaam(k.p), huidig) === true
  const keus = [...nieuwsteChats(alle.filter(vanAnder), huidig, ANDER_AANTAL), ...nieuwsteChats(alle.filter(k => !vanAnder(k)), huidig, AANTAL)]
  const lees = async (k: (typeof keus)[number]): Promise<Deelchat> => {
    // only the start of the file: a chat log can be tens of megabytes, the first question stands at its top
    const kop: string[] = []
    try {
      for await (const r of regels($, k.p, Math.min(k.size, DEEL_KOP))) kop.push(r)
    } catch {}
    // the name the app shows stands in the tail (written again every turn); without one, the first question
    const staart: string[] = []
    try {
      for await (const r of regels($, k.p, k.size, undefined, Math.max(0, k.size - DEEL_KOP))) staart.push(r)
    } catch {}
    const titel = naamUit(staart.join('\n')) || naamUit(kop.join('\n')) || titelUit(kop.join('\n'))
    return { id8: id8(k.p), datum: chatDatum(k.mtimeMs), titel, mtimeMs: k.mtimeMs, pad: k.p.replaceAll('\\', '/'), isAnder: isAnderAccount(perChat, sessieNaam(k.p), huidig) }
  }
  chats.push(...(await samenDoen(keus, lees)))
  chatlijstStaat.deelLijst = { t: Date.now(), chats, accs: [...accs] }
  await logRegel($, { k: 'deellijst', ms: Date.now() - begonnen, gezien: alle.length, chats: chats.length, accounts: accs.size })
}
/** The list for this draw, never waited for: until 0.61.33 the first press on the tab stood still until every chat was read, so the
 *  button seemed dead. The list there is (or none, with a line that says so) shows at once, and the panel draws again when it is read. */
export function zorgDeelLijst($: EngineInterface) {
  if ((!chatlijstStaat.deelLijst || Date.now() - chatlijstStaat.deelLijst.t > DEEL_HOUD_MS) && !chatlijstStaat.deelBezig) {
    const bezig: Promise<void> = haalDeelLijst($)
      .catch(f => {
        // what was read before stays, and the next try is after DEEL_HOUD_MS: a read that keeps failing must not draw the panel over and over
        chatlijstStaat.deelLijst = { t: Date.now(), chats: chatlijstStaat.deelLijst?.chats ?? [], accs: chatlijstStaat.deelLijst?.accs ?? [] }
        meldVeilig($, 'fout', 'deellijst', 'lezen', f instanceof Error ? f.message : String(f))
      })
      .finally(() => {
        if (chatlijstStaat.deelBezig === bezig) chatlijstStaat.deelBezig = null
      })
    chatlijstStaat.deelBezig = bezig
    void bezig.then(() => zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))).catch(() => undefined)
  }

  return { ...(chatlijstStaat.deelLijst ?? { t: 0, chats: [] as Deelchat[], accs: [] as string[] }), zoekt: !chatlijstStaat.deelLijst }
}
// LeanMap/samengevoegd.json: every merge or take-over, appended to. null when the file is there but could not be read (then nothing is written over it).
async function samenPad($: EngineInterface) {
  return `${await map($)}/LeanMap/samengevoegd.json`
}
export async function leesSamen($: EngineInterface): Promise<Samenvoeging[] | null> {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await samenPad($)))
    return Array.isArray(j) ? (j as Samenvoeging[]) : []
  } catch (e) {
    // busy: nothing is written over the file; otherwise (not there yet, or not a list) the file starts empty, as the other books do
    return /EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i.test(String(e)) ? null : []
  }
}
export async function schrijfSamen($: EngineInterface, s: Omit<Samenvoeging, 't'>) {
  const lijst = await leesSamen($)
  if (!lijst) return
  const nu = await $.clock.now().catch(() => Date.now())
  lijst.push({ ...s, t: new Date(nu).toISOString() })
  await $.fs.write(await samenPad($), JSON.stringify(lijst)).catch(() => undefined)
}
/** A new chat in the Claude desktop app with the request filled in (not sent), through the app's own link claude://code/new. Only where
 *  the desktop app draws this session; false where it does not, the link is too long for the system, or the opener fails. */
const LINK_MAX = 1800
export async function opent($: EngineInterface, tekst: string): Promise<boolean> {
  try {
    const vlakken = await $.session.surfaces()
    if (!vlakken.some(v => String(v) === 'desktop')) return false
    const cwd = await $.session.cwd().catch(() => '')
    const url = `claude://code/new?q=${encodeURIComponent(tekst)}${cwd ? `&folder=${encodeURIComponent(cwd)}` : ''}`
    if (url.length > LINK_MAX) return false
    const sys = (await $.session.machine()).sysname
    const argv = sys === 'Windows_NT' ? ['rundll32', 'url.dll,FileProtocolHandler', url] : sys === 'Darwin' ? ['open', url] : ['xdg-open', url]
    const r = await $.process.run(argv, { timeoutMs: 10_000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}
