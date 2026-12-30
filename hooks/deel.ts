// The share tab: working with two accounts is cheaper, and the chats of all accounts on this computer can be taken over or merged
// here. Pure: no $, no network, nothing written. Chat titles stay on the screen and are never sent anywhere.
import { t } from './taal'
import { dollar } from './geld'
import { MIN_USD_PER_PCT, perWeek } from './spaar'
import type { Abo } from './spaar'

export const AANTAL = 20
// The other account's chats in the list: up to this many (the newest); 8 are shown until "Toon alle" is pressed.
export const ANDER_AANTAL = 200

/** isAnder: the desktop app lists this chat under another account than the chat that is open now; null when the app's list does not say. */
export type Deelchat = { id8: string; datum: string; titel: string; mtimeMs: number; pad: string; isAnder: boolean | null }
export type Kaartje = { p: string; mtimeMs: number }
/** One merge or take-over, as kept in LeanMap/samengevoegd.json: the chat it went into, the chats it took, their titles, the time (ISO). */
export type Samenvoeging = { doel: string; bronnen: string[]; titels: string[]; t: string }

/** The session id: the file name without .jsonl. */
export const sessieNaam = (p: string) => (p.split(/[\\/]/).pop() ?? '').replace(/\.jsonl$/i, '')
/** The first 8 characters of the session id: the id the people and the kaart skill see. */
export const id8 = (p: string) => sessieNaam(p).slice(0, 8)
/** Local date and time, YYYY-MM-DD HH:MM. */
export const datum = (ms: number) => {
  const d = new Date(ms)
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`
}
/** The newest chats (no subagent files), without the current chat, newest first. */
export const nieuwsteChats = <K extends Kaartje>(lijst: K[], huidig: string, n = AANTAL): K[] =>
  lijst
    .filter(k => !/[\\/]subagents[\\/]/.test(k.p) && sessieNaam(k.p) !== huidig)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, n)
// What the app itself puts in a user message (<system-reminder>…</system-reminder>, <command-name>…, <side-sessions-event>…): not the person's words.
const HARNAS = /<([a-z]+(?:-[a-z]+)+)\b[^>]*>[\s\S]*?<\/\1>/g
// A chat that another chat started opens with this line before its task; the task is the title.
const GESTART = /^Background \(from the session that started this one\):\s*/
/**
 * The folders that hold chat logs: the one of this Claude Code (CLAUDE_CONFIG_DIR, when set) and the usual one in the home folder,
 * so a second account that runs with its own settings folder still sees the chats of the first. No folder twice.
 */
export const chatMappen = (cfg: string, huis: string): string[] => {
  const norm = (p: string) => p.replaceAll('\\', '/').replace(/\/+$/, '')
  const uit = [cfg ? `${norm(cfg)}/projects` : '', huis ? `${norm(huis)}/.claude/projects` : ''].filter(Boolean)
  return uit.filter((p, i) => uit.findIndex(q => q.toLowerCase() === p.toLowerCase()) === i)
}
/**
 * The name the app gave the chat: the last custom-title line in this piece of its log, or '' when there is none.
 * The app writes that line again every turn, so the tail of the file has the current name.
 */
export const naamUit = (tekst: string): string => {
  let naam = ''
  for (const regel of tekst.split('\n')) {
    if (!regel.includes('"custom-title"')) continue
    try {
      const j = JSON.parse(regel) as { type?: unknown; customTitle?: unknown }
      if (j.type === 'custom-title' && typeof j.customTitle === 'string' && j.customTitle.trim()) naam = j.customTitle.replace(/\s+/g, ' ').trim()
    } catch {}
  }
  return naam.length > 60 ? naam.slice(0, 59) + '…' : naam
}
/**
 * Where the desktop app may keep its list of chats per account, below the home folder: `<here>/<account>/<org>/local_*.json`.
 * The Windows Store build keeps it in a folder of its own under Claude-Data, whose name the caller looks up (appNamen).
 */
export const appMappen = (huis: string, appNamen: string[]): string[] => {
  const h = huis.replaceAll('\\', '/').replace(/\/+$/, '')
  if (!h) return []
  return [
    ...appNamen.map(n => `${h}/AppData/Local/Claude-Data/${n}/claude-code-sessions`),
    `${h}/AppData/Roaming/Claude/claude-code-sessions`,
    `${h}/Library/Application Support/Claude/claude-code-sessions`,
    `${h}/.config/Claude/claude-code-sessions`,
  ]
}
/** The account folder of a file in the app's list (`<root>/<account>/<org>/local_x.json`), or '' when it is not such a file. */
export const appAccount = (root: string, pad: string): string => {
  const r = root.replaceAll('\\', '/').replace(/\/+$/, '') + '/'
  const p = pad.replaceAll('\\', '/')
  if (!p.toLowerCase().startsWith(r.toLowerCase())) return ''
  const delen = p.slice(r.length).split('/')
  return delen.length === 3 && /^local_.*\.json$/i.test(delen[2] ?? '') ? (delen[0] ?? '') : ''
}
/** The chat ids named at the start of one file of the app's list. */
export const appChatIds = (begin: string): string[] => [...begin.matchAll(/"(?:cliSessionId|lastAssistantCliSessionId)"\s*:\s*"([0-9a-f-]{5,36})"/gi)].map(m => (m[1] ?? '').toLowerCase())
/** Whether a chat is of another account than the open one: null when either is not in the app's list. */
export const isAnderAccount = (perChat: Map<string, string>, chat: string, huidig: string): boolean | null => {
  const a = perChat.get(chat.toLowerCase())
  const b = perChat.get(huidig.toLowerCase())
  return a && b ? a !== b : null
}
/** The first user line of a chat log (text only, no tool results), at most 60 characters. */
export const titelUit = (tekst: string): string => {
  for (const regel of tekst.split('\n')) {
    let j: any
    try {
      j = JSON.parse(regel)
    } catch {
      continue
    }
    if (j?.type !== 'user' || j.isMeta) continue
    const c = j.message?.content
    const s = (typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x?.type === 'text').map(x => String(x.text ?? '')).join(' ') : '').replace(HARNAS, ' ').replace(/\s+/g, ' ').trim().replace(GESTART, '')
    if (s) return s.length > 60 ? s.slice(0, 59) + '…' : s
  }
  return ''
}
/** The merges a chat took part in, as the source or as the chat it went into (matched on its first 8 characters). */
export const samenVoor = (lijst: Samenvoeging[], id8: string): Samenvoeging[] =>
  lijst.filter(s => s.bronnen.includes(id8) || s.doel.slice(0, 8) === id8)
/** The dim line a hover on the mark reveals: the titles and the local date and time of the latest merge of this chat. '' when none. */
export const samenRegel = (lijst: Samenvoeging[], id8: string): string => {
  const laatste = samenVoor(lijst, id8).sort((a, b) => Date.parse(b.t) - Date.parse(a.t))[0]
  if (!laatste) return ''
  const titels = laatste.titels.filter(Boolean).join(', ') || laatste.bronnen.join(', ')
  const op = datum(Date.parse(laatste.t))
  return t(`Samengevoegd met ${titels} op ${op}`, `Merged with ${titels} on ${op}`)
}
/** Monthly list prices in dollars, from claude.com/pricing on 14 Dec 2026: Max (5 times Pro) and Ultra (10 times the weekly usage of Pro). */
export const MAX_USD = 100
export const ULTRA_USD = 200
/** The API value of the whole weekly limit: the measured dollars per percent times 100. 0 while not measured. */
export const weekWaarde = (a: Abo) => (a.usdPerPct >= MIN_USD_PER_PCT ? a.usdPerPct * 100 : 0)
/**
 * How many times cheaper than API price the subscription is when its weekly limit is used in full: the API value of that limit over
 * the price of a week (perWeek), one decimal. Null when the subscription is not calibrated yet or the price is 0.
 */
export const voordeel = (a: Abo): number | null => {
  const w = weekWaarde(a)
  if (!(a.prijsMaand > 0) || !(w > 0)) return null
  return Math.round((w / perWeek(a.prijsMaand)) * 10) / 10
}
/** Small source line under the first line of the explanation. */
export const bronRegel = () => t('Prijzen van claude.com/pricing, 14-12-2026; kijk daar voor de actuele.', 'Prices from claude.com/pricing, 14 Dec 2026; check there for the current ones.')
/** The explanation at the top of the tab: plain, the factor line only when it is known. */
export const uitlegRegels = (a: Abo): string[] => {
  const uit = [
    t(
      `Een abonnement is een vast bedrag: Max ${dollar(MAX_USD)} en Ultra ${dollar(ULTRA_USD)} per maand. Hetzelfde werk kost tegen API-prijs veel meer.`,
      `A subscription is a fixed amount: Max ${dollar(MAX_USD)} and Ultra ${dollar(ULTRA_USD)} a month. The same work costs far more at API price.`,
    ),
  ]
  const n = voordeel(a)
  if (n !== null)
    uit.push(
      t(
        `Jouw abonnement: ${dollar(perWeek(a.prijsMaand))} per week voor ongeveer ${dollar(weekWaarde(a))} aan API-waarde, bij vol gebruik ${n}× goedkoper (berekend).`,
        `Your subscription: ${dollar(perWeek(a.prijsMaand))} a week for about ${dollar(weekWaarde(a))} of API value, used in full ${n}× cheaper (calculated).`,
      ),
    )
  uit.push(
    t(
      'Een tweede abonnement verdubbelt die ruimte; het tweede account gaat hier verder in dezelfde chats.',
      'A second subscription doubles that room; the second account continues the same chats here.',
    ),
  )
  return uit
}
// The marks in front of a chat's name: taken over from another chat, and working together with another chat.
export const TEKEN_OVER = '\u21aa'
export const TEKEN_SAMEN = '\u21c4'
/** A chat's name as a request carries it: one line, no quotes or brackets, no mark from an earlier take-over, at most 80 long. */
export const naamSchoon = (titel: string) =>
  titel
    .replace(/["[\]\s]+/g, ' ')
    .replace(/^[\u21aa\u21c4\ufe0e\ufe0f ]+/, '')
    .slice(0, 80)
    .replace(/[\ud800-\udbff]$/, '')
    .trim()
/** The request put ready in the prompt for one chat (not sent). The file is named in full: the kaart skill then finds it in any
 *  settings folder. The chat's own name goes with it: the new chat is named after it (overnameNaam). */
export const neemTekst = (id8: string, pad: string, titel = '') => {
  const naam = naamSchoon(titel)
  const id = naam ? `"${naam}" (${id8})` : id8
  return t(
    `Ga hier verder met chat ${id}. Gebruik de kaart-skill op het bestand ${pad}, lees wat erin staat en pak het werk op waar het gestopt is.`,
    `Continue here with chat ${id}. Use the kaart skill on the file ${pad}, read what is in it and pick up the work where it stopped.`,
  )
}
/** The request put ready in the prompt for merging chosen chats into this one (not sent). */
export const samenTekst = (chats: { id8: string; pad: string }[]) => {
  const ids = chats.map(c => c.id8).join(', ')
  const paden = chats.map(c => c.pad).join(', ')
  return t(
    `Voeg de chats ${ids} samen tot deze chat. Gebruik de kaart-skill op elk van deze bestanden: ${paden}. Neem de belangrijke punten daarvan over in deze chat.`,
    `Merge the chats ${ids} into this one. Use the kaart skill on each of these files: ${paden}. Take over the important points into this chat.`,
  )
}
