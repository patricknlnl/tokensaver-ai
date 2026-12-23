// Subscription or API: which login and plan this chat runs on, its price and its limits.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { voegSamen } from './instel'
import type { Bron } from './instel'
import { huisVan, map, meldVeilig } from './map'
import { aboMelding, boekLimieten, herstelAbo, ijk, isAbo, leegAbo, leesLimieten, planNaam, standaardPrijs } from './spaar'
import type { Abo, Login } from './spaar'
import { leesBoek, verbruikStaat } from './verbruik'

// Subscription or API: the kind of login says it, and only a subscription reports limit windows. Asked once per chat.
let bronNu: Bron | null = null

// Shared with other files: read and set as abonnementStaat.<name>.
export const abonnementStaat = {
  planNu: '',
}

let loginNu: Login = { soort: '', type: '', tier: '', naam: '' }
export async function leesBron($: EngineInterface): Promise<Bron> {
  if (bronNu !== null) return bronNu
  let soort = ''
  let heeftLimiet = false
  try {
    soort = (await $.session.identity()).kind ?? ''
  } catch {
    soort = ''
  }
  try {
    heeftLimiet = (await $.session.usage()).rateLimits.some(l => l.kind === 'five_hour' || l.kind === 'seven_day')
  } catch {
    heeftLimiet = false
  }
  try {
    // the plan's name is in the login record the person's own config file keeps (in CLAUDE_CONFIG_DIR when that is set)
    const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) || (await huisVan($))
    const o = (JSON.parse(await $.fs.read(`${cfg}/.claude.json`)) as { oauthAccount?: Record<string, unknown> }).oauthAccount
    const veld = (k: string) => (typeof o?.[k] === 'string' ? (o[k] as string) : '')
    loginNu = { soort, type: veld('organizationType'), tier: veld('organizationRateLimitTier'), naam: veld('planDisplayName') }
  } catch {
    loginNu = { soort, type: '', tier: '', naam: '' }
  }
  abonnementStaat.planNu = planNaam(loginNu)
  const bron: Bron = heeftLimiet || soort === 'claude.ai' ? 'abo' : soort === '' || soort === 'none' || soort === 'oauth-token' ? '' : 'api'
  if (bron !== '') bronNu = bron // not known yet (no answer from the server): ask again later

  return bron
}
// The plan this chat runs on goes into the reports once per chat, after an answer (the limits are known then), so a plan the plugin does
// not know shows up by itself. When the source is not known after the first answer, the next two are waited for.
let aboPogingen = 0
export async function meldAbo($: EngineInterface) {
  if (aboPogingen >= 3) return
  aboPogingen++
  const bron = await leesBron($)
  if (bron === '' && aboPogingen < 3) return
  aboPogingen = 3
  const m = aboMelding(bron, loginNu)
  meldVeilig($, m.t, 'abonnement', m.soort, m.regel)
}
// The source a saving is booked under. On a subscription whose 5-hour or weekly limit is full, work goes on only as extra usage, paid
// per token: those savings are real dollars, so they count as API (and the credit takes 5% of them, tegoed.ts). Asked at most once a minute.
let volNu = { t: -Infinity, vol: false }
export async function spaarBron($: EngineInterface): Promise<Bron> {
  const bron = await leesBron($)
  if (bron !== 'abo') return bron
  const nu = await $.clock.now()
  if (nu - volNu.t > 60_000) {
    const lijst = await $.session.usage().then(u => u.rateLimits).catch(() => [])
    volNu = { t: nu, vol: lijst.some(l => (l.kind === 'five_hour' || l.kind === 'seven_day') && l.percentUsed >= 100) }
  }

  return volNu.vol ? 'api' : 'abo'
}
// The subscription: its price and how many dollars of API value make one percent of the weekly limit (LeanMap/abo.json, per account as the limit is).
export async function aboPad($: EngineInterface) {
  return `${await map($)}/LeanMap/abo${await eigen($)}.json`
}
export async function leesAbo($: EngineInterface): Promise<Abo> {
  await leesBron($).catch(() => '')
  let a = leegAbo()
  try {
    const j: unknown = JSON.parse(await $.fs.read(await aboPad($)))
    const h = herstelAbo(j)
    if (isAbo(h)) a = h
  } catch {
    // first time
  }

  // the price of the plan of now, not the one kept from before (someone who went from Pro to Max); an assumed price is never kept here
  const prijs = standaardPrijs(abonnementStaat.planNu)

  return a.isEigenPrijs || prijs === 0 ? a : { ...a, prijsMaand: prijs }
}
export async function ijkAbo($: EngineInterface) {
  if ((await leesBron($)) !== 'abo') return
  const l = (await $.session.usage()).rateLimits.find(x => x.kind === 'seven_day')
  if (!l) return
  let usd = 0
  for (const r of Object.values(voegSamen(await leesBoek($), verbruikStaat.teller).dag)) for (const [k, p] of Object.entries(r)) if (k.endsWith('|abo')) usd += p.usd
  const a = await leesAbo($)
  const n = ijk(a, l.resetsAt ?? '', l.percentUsed, usd)
  if (JSON.stringify(n) !== JSON.stringify(a)) await $.fs.write(await aboPad($), JSON.stringify(n))
}
// Every limit window the server reports is kept (LeanMap/limieten.json), also the ones the plugin has no name for.
async function limietPad($: EngineInterface) {
  return `${await map($)}/LeanMap/limieten.json`
}
export async function bewaarLimieten($: EngineInterface) {
  const lijst = (await $.session.usage()).rateLimits
  if (!lijst.length) return
  const was = await $.fs.read(await limietPad($)).catch(() => '')
  const nu = JSON.stringify(boekLimieten(leesLimieten(was), lijst, new Date(await $.clock.now()).toISOString()))
  if (nu !== was) await $.fs.write(await limietPad($), nu)
}
