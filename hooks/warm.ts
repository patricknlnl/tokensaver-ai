// Keeping the main chat's prompt cache warm through a pause. After its last request the cache lives one hour; when it lapses the
// whole chat is written again at twice the input price. A read just before that costs the chat at the read price (a fortieth of
// writing it) and starts the hour again. Only where the hour is known from what the API reported, and never once it has lapsed.
import { prijs } from './geld'
import type { Verbruik } from './geld'

export const TTL_MS = 3_600_000
export const MARGE_MS = 5 * 60_000
/** Under this many tokens writing the chat again costs too little to bother. */
export const MIN_CTX = 30_000
export type Laatste = { at: number; ctx: number; model: string; isUur: boolean }
/** LeanMap/warmhouden: how many times per pause, 0 (off) to 3. */
export const leesMax = (t: string) => {
  const n = Number(t.trim())

  return n === 1 || n === 2 || n === 3 ? n : 0
}
// The lifetime is known only from a request that wrote: all of it for one hour. One that only read keeps what was known.
export const gezien = (u: Verbruik, at: number, vorige: Laatste | null): Laatste => {
  const u1 = u.ephemeral_1h_input_tokens ?? 0
  const u5 = u.ephemeral_5m_input_tokens ?? 0

  return {
    at,
    ctx: u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens + u.output_tokens,
    model: u.model,
    isUur: u1 + u5 > 0 ? u1 > 0 && u5 === 0 : (vorige?.isUur ?? false),
  }
}
/** How long from `nu` until the read should go out: five minutes before the hour is over. */
export const wachtMs = (l: Laatste, nu: number) => l.at + TTL_MS - MARGE_MS - nu
/** Why no read may go out at `nu`, '' when one may: for the log book, so that a pause that went cold anyway can be explained. */
export type WarmNiet = '' | 'uit' | 'geen-verzoek' | 'geen-uur' | 'max' | 'klein' | 'te-laat' | 'te-vroeg'
// A timer that fires late (the computer slept) finds the hour over: then a read would write the whole chat for nothing.
export const waaromNiet = (l: Laatste | null, nu: number, gedaan: number, max: number): WarmNiet => {
  if (max <= 0) return 'uit'
  if (!l) return 'geen-verzoek'
  if (!l.isUur) return 'geen-uur'
  if (gedaan >= max) return 'max'
  if (l.ctx < MIN_CTX) return 'klein'
  if (nu - l.at >= TTL_MS - 30_000) return 'te-laat'

  return nu - l.at < TTL_MS - 2 * MARGE_MS ? 'te-vroeg' : ''
}
export const magWarm = (l: Laatste | null, nu: number, gedaan: number, max: number): l is Laatste => waaromNiet(l, nu, gedaan, max) === ''
/** Dollars of one read of the chat, and of writing it again, at API list price; 0 for a model without a price. */
export const leesKost = (l: Laatste) => ((prijs(l.model, l.ctx)?.[1] ?? 0) * l.ctx) / 1e6
export const schrijfKost = (l: Laatste) => ((prijs(l.model, l.ctx)?.[0] ?? 0) * 2 * l.ctx) / 1e6
/** Dollars a request cost that the API answered, at list price: cache written for one hour. */
export const forkKost = (model: string, u: { input_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number; output_tokens?: number; ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number }) => {
  const lees = u.cache_read_input_tokens ?? 0
  const schrijf = u.cache_creation_input_tokens ?? 0
  const inn = u.input_tokens ?? 0
  const p = prijs(model, lees + schrijf + inn)
  // without a split the write is the 1-hour kind (the main chat's cache)
  const vijf = u.ephemeral_5m_input_tokens || u.ephemeral_1h_input_tokens ? Math.min(schrijf, u.ephemeral_5m_input_tokens ?? 0) : 0

  return p ? (lees * p[1] + inn * p[0] + vijf * p[0] * 1.25 + (schrijf - vijf) * p[0] * 2 + (u.output_tokens ?? 0) * p[2]) / 1e6 : 0
}
// What keeping warm saved, measured at the first request after the pause: it came more than an hour after the last real request
// (`sinds`), so without the reads the cache had lapsed, and it read the chat instead of writing it. Then what was read is
// counted at the difference between writing and reading. A request within the hour, or one that wrote the chat after all: 0.
export const gered = (u: Verbruik, sinds: number, verstuurd: number) => {
  const alles = u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens
  const p = prijs(u.model, alles)
  if (!p || verstuurd - sinds <= TTL_MS || u.cache_read_input_tokens < 0.5 * alles) return 0

  return (u.cache_read_input_tokens * (p[0] * 2 - p[1])) / 1e6
}
