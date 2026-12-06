// Checks and activates what the seller signs, with Ed25519 (the plugin engine has no WebCrypto, so node does it):
//   node tegoed.mjs check <code>            the code's content, offline
//   node tegoed.mjs activeer <code>         binds the code to this computer at the server; prints the code with its proof
//   node tegoed.mjs alles <tegoed.json> <licentie.json>   which stored codes and which licence are really signed for this computer
//   node tegoed.mjs machine                 this computer's id
//   node tegoed.mjs bijladen <tegoed.json>  an automatic top-up on the kept card: prints {code} (with its proof) or {fout, uit}
//   node tegoed.mjs stand <tegoed.json> aan|uit   turns automatic top-ups on or off at the server: prints {aan} or {fout}
//   node tegoed.mjs welkom                  asks the one welcome credit for this computer and account: prints {code} or {fout, klaar}
// Three kinds, each "<kind>.<payload>.<signature>", both base64url, the payload JSON with v:1:
//   ts1  a tegoed code {id,usd,betaald,d}, made after payment (verkoop/server or verkoop/maak-code.mjs)
//   ta1  its activation {s:"activatie",id,m,usd,betaald,d,a}: the server's proof that this code is used on computer m
//   tl1  a licence {s:"licentie",betaald,plannen,open,tot,m}: replaces the plugin's own rules (hooks/licentie.ts); m '' = any computer
// Only the public key is here; the private key never leaves the seller.
import { createHash, createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import os from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const PUBLIEK = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAItXFeUUDe0hqu4ZbHF+9Y6MUlk6Iq9GsHwPTsDdGEOk=
-----END PUBLIC KEY-----
`
/**
 * The language the person sees, by the rule of taal.ts: LeanMap/taal ("nl" or "en"), else Claude Code's `language` setting, else
 * English. The server answers in Dutch; its known texts are put into English here (vertaal), anything else passes as it came.
 */
export const kiesTaal = ({ lokaal = process.platform === 'win32' ? process.env.LOCALAPPDATA || join(os.homedir(), 'AppData', 'Local') : process.platform === 'darwin' ? join(os.homedir(), 'Library', 'Application Support') : join(os.homedir(), '.local', 'share'), config = process.env.CLAUDE_CONFIG_DIR || join(os.homedir(), '.claude') } = {}) => {
  try {
    const k = readFileSync(join(lokaal, 'LeanMap', 'taal'), 'utf8').trim().toLowerCase()
    if (k === 'nl' || k === 'en') return k
  } catch {
    // no choice kept
  }
  try {
    const l = JSON.parse(readFileSync(join(config, 'settings.json'), 'utf8'))?.language
    if (typeof l === 'string' && l.trim()) return /^(nl([-_].*)?|dutch|nederlands)$/i.test(l.trim()) ? 'nl' : 'en'
  } catch {
    // no settings or not JSON
  }

  return 'en'
}
let taal = null
/** Sets the language (tests); without it the first text reads it with kiesTaal. */
export const zetTaal = x => {
  taal = x
}
const t = (nl, en) => ((taal ??= kiesTaal()) === 'en' ? en : nl)
/** The server's texts (Dutch) and their English, as [pattern, English with $1.. for the parts kept]. */
const SERVER_EN = [
  [/^Automatisch bijladen is op deze computer niet bekend\. Koop opnieuw tegoed met automatisch bijladen aangevinkt\.$/, 'Automatic top-up is not known on this computer. Buy credit again with automatic top-up ticked.'],
  [/^Automatisch bijladen is op deze computer niet bekend\.$/, 'Automatic top-up is not known on this computer.'],
  [/^Automatisch bijladen lukte niet: je bank weigerde de betaling of vroeg om bevestiging\. Het staat nu uit; koop tegoed met de hand om het weer aan te zetten\.$/, 'The automatic top-up failed: your bank refused the payment or asked for confirmation. It is off now; buy credit by hand to turn it back on.'],
  [/^Automatisch bijladen lukte nu niet\. Het wordt later opnieuw geprobeerd\.$/, 'The automatic top-up failed just now. It will be tried again later.'],
  [/^Automatisch bijladen staat uit\.?$/, 'Automatic top-up is off.'],
  [/^Er ging iets mis\. Probeer het zo nog eens\.$/, 'Something went wrong. Please try again shortly.'],
  [/^Er is nu geen welkomsttegoed\.$/, 'There is no welcome credit right now.'],
  [/^Er wordt al bijgeladen\.$/, 'A top-up is already under way.'],
  [/^Het welkomsttegoed is op deze computer of dit account al gebruikt\.$/, 'The welcome credit has already been used on this computer or this account.'],
  [/^Het welkomsttegoed van vandaag is op\. Probeer het morgen\.$/, "Today's welcome credits are gone. Please try tomorrow."],
  [/^Je kaart werd geweigerd\. Koop tegoed met automatisch bijladen aangevinkt om het met je kaart weer aan te zetten\.$/, 'Your card was declined. Buy credit with automatic top-up ticked to turn it back on with your card.'],
  [/^Onbekende computer\.$/, 'Unknown computer.'],
  [/^Ongeldige code\. Kopieer hem in zijn geheel uit de mail, beginnend met ts1\.$/, 'Invalid code. Copy it whole from the e-mail, starting with ts1.'],
  [/^Te veel pogingen\. Probeer het over een minuut weer\.$/, 'Too many attempts. Please try again in a minute.'],
  [/^Vandaag is er vanaf dit adres al een welkomsttegoed gegeven\. Probeer het morgen\.$/, 'A welcome credit was already given from this address today. Please try tomorrow.'],
  [/^Welkomsttegoed vraagt een aangemeld Claude-account op deze computer\.$/, 'The welcome credit needs a signed-in Claude account on this computer.'],
  [/^Deze code is al op een andere computer in gebruik\. Nieuwe computer\? Mail ons met je code, dan zetten we hem over\.$/, 'This code is already in use on another computer. New computer? E-mail us with your code and we will move it over.'],
  [/^Deze code is al op een andere computer in gebruik\. Nieuwe computer\? Mail (.*) met je code, dan zetten we hem over\.$/, 'This code is already in use on another computer. New computer? E-mail $1 with your code and we will move it over.'],
  [/^Je maandgrens voor automatisch bijladen \(\$([\d.,]+)\) is bereikt\. Volgende maand gaat het weer vanzelf; nu kun je tegoed met de hand kopen\.$/, 'Your monthly limit for automatic top-ups ($$$1) has been reached. Next month it runs again by itself; for now you can buy credit by hand.'],
]
/** A text from the server in the language the person sees. */
export const vertaal = tekst => {
  if (t('nl', 'en') === 'nl') return tekst
  for (const [p, en] of SERVER_EN) if (p.test(tekst)) return tekst.replace(p, en)

  return tekst
}
const geenVerbinding = (zo = false) => t(`Geen verbinding met de server van tokensaver.ai.${zo ? ' Probeer het zo nog eens.' : ''}`, `No connection with the tokensaver.ai server.${zo ? ' Please try again shortly.' : ''}`)
const weigerde = r => (typeof r.fout === 'string' ? vertaal(r.fout) : t(`De server weigerde (${r.status}).`, `The server refused (${r.status}).`))
const klopt = () => t('Het antwoord van de server klopt niet.', "The server's answer does not check out.")
const ONGELDIG = () => t('Ongeldige code. Kopieer hem in zijn geheel uit de mail, beginnend met ts1.', 'Invalid code. Copy it whole from the e-mail, starting with ts1.')
/** Where codes are activated. TOKENSAVER_SERVER overrides it (a test server); what it answers is checked with PUBLIEK all the same. */
export const SERVER = 'https://api.tokensaver.ai'

const isId = x => typeof x === 'string' && /^[\w-]{4,64}$/.test(x)
const isLijst = x => Array.isArray(x) && x.every(y => typeof y === 'string')
const isBedrag = (x, min) => Number.isFinite(x) && x >= min && x <= 1_000_000

/** The payload of a token of this kind when its signature is right; null for anything else. */
export const ontpak = (soort, token, publiek = PUBLIEK) => {
  try {
    const delen = String(token).trim().split('.')
    if (delen.length !== 3 || delen[0] !== soort || delen[1].length > 4000) return null
    const data = Buffer.from(delen[1], 'base64url')
    if (!verify(null, data, createPublicKey(publiek), Buffer.from(delen[2], 'base64url'))) return null
    const o = JSON.parse(data.toString('utf8'))

    return o && typeof o === 'object' && o.v === 1 ? o : null
  } catch {
    return null
  }
}
const codeVan = o => (isId(o.id) && isBedrag(o.usd, 0.01) && isBedrag(o.betaald, 0) && typeof o.d === 'string' ? { id: o.id, usd: o.usd, betaald: o.betaald, d: o.d } : null)

/** The code's content when the signature is right and the content is sound; null for anything else. */
export const controleer = (code, publiek = PUBLIEK) => {
  const o = ontpak('ts1', code, publiek)

  return o && o.s === undefined ? codeVan(o) : null
}
/** An activation proof for computer `machine`: the code it stands for, or null. */
export const controleerBewijs = (bewijs, machine, publiek = PUBLIEK) => {
  const o = ontpak('ta1', bewijs, publiek)

  return o && o.s === 'activatie' && o.m === machine ? codeVan(o) : null
}
/** A licence for this computer: its rules, or null. */
export const controleerLicentie = (token, machine, publiek = PUBLIEK) => {
  const o = ontpak('tl1', token, publiek)
  if (!o || o.s !== 'licentie' || !isLijst(o.betaald) || !isLijst(o.plannen) || !isLijst(o.open) || typeof o.tot !== 'string') return null
  if (typeof o.m === 'string' && o.m !== '' && o.m !== machine) return null

  return { v: 1, betaald: o.betaald, plannen: o.plannen, open: o.open, tot: o.tot }
}
/** This computer, the same every time: not secret, only so one code is not used on many computers. */
export const machine = () => {
  let gebruiker = ''
  try {
    gebruiker = os.userInfo().username
  } catch {
    gebruiker = ''
  }

  return createHash('sha256').update(['tokensaver', os.hostname(), gebruiker, os.homedir(), os.platform()].join('|')).digest('base64url').slice(0, 22)
}
/** The automatic top-up the server handed out with an activation: {abo, sleutel, bedrag, onder, maand, aan}, or null. */
export const leesBijladen = b =>
  b && typeof b === 'object' && isId(b.abo) && typeof b.sleutel === 'string' && /^[\w-]{20,100}$/.test(b.sleutel) && isBedrag(b.bedrag, 1) && isBedrag(b.onder, 0) && isBedrag(b.maand, 1)
    ? { abo: b.abo, sleutel: b.sleutel, bedrag: b.bedrag, onder: b.onder, maand: b.maand, aan: b.aan !== false }
    : null
const post = async (server, pad, body) => {
  try {
    const r = await fetch(`${server.replace(/\/$/, '')}${pad}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(45_000) })
    const o = await r.json().catch(() => ({}))

    return { ok: r.ok, status: r.status, o: o && typeof o === 'object' ? o : {} }
  } catch {
    return null
  }
}
const bijladenUit = tegoedTekst => {
  try {
    return leesBijladen(JSON.parse(tegoedTekst)?.bijladen)
  } catch {
    return null
  }
}
/**
 * An automatic top-up: the server pays with the kept card and returns a new code, already bound to this computer.
 * Returns { code: {id,usd,betaald,d,bewijs} } or { fout: text for the person, uit: true when it is off from now on }.
 */
export const bijladen = async (tegoedTekst, { server = process.env.TOKENSAVER_SERVER || SERVER, publiek = PUBLIEK, m = machine() } = {}) => {
  const b = bijladenUit(tegoedTekst)
  if (!b) return { fout: t('Automatisch bijladen staat niet aan op deze computer.', 'Automatic top-up is not on for this computer.'), uit: true }
  const r = await post(server, '/bijladen', { abo: b.abo, machine: m, sleutel: b.sleutel })
  if (!r) return { fout: geenVerbinding() }
  if (!r.ok) return { fout: weigerde({ fout: r.o.fout, status: r.status }), ...(r.o.uit === true ? { uit: true } : {}) }
  const c = controleerBewijs(r.o.bewijs, m, publiek)

  return c ? { code: { ...c, bewijs: r.o.bewijs } } : { fout: klopt() }
}
/** Turns automatic top-ups on or off at the server. Returns { aan } or { fout }. */
export const stand = async (tegoedTekst, aan, { server = process.env.TOKENSAVER_SERVER || SERVER, m = machine() } = {}) => {
  const b = bijladenUit(tegoedTekst)
  if (!b) return { fout: t('Automatisch bijladen is op deze computer niet bekend.', 'Automatic top-up is not known on this computer.') }
  const r = await post(server, '/bijladen/stand', { abo: b.abo, machine: m, sleutel: b.sleutel, aan })
  if (!r) return { fout: geenVerbinding() }

  return r.ok && typeof r.o.aan === 'boolean' ? { aan: r.o.aan } : { fout: weigerde({ fout: r.o.fout, status: r.status }) }
}
/**
 * Asks the server to bind the code to this computer. The same computer again is fine; another one is refused.
 * Returns { code: {id,usd,betaald,d,bewijs} } or { fout: text for the person }.
 */
export const activeer = async (code, { server = process.env.TOKENSAVER_SERVER || SERVER, publiek = PUBLIEK, m = machine() } = {}) => {
  if (!controleer(code, publiek)) return { fout: ONGELDIG() }
  let antwoord
  try {
    const r = await fetch(`${server.replace(/\/$/, '')}/activeer`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: String(code).trim(), machine: m }),
      signal: AbortSignal.timeout(15_000),
    })
    antwoord = await r.json().catch(() => ({}))
    if (!r.ok) return { fout: weigerde({ fout: antwoord.fout, status: r.status }) }
  } catch {
    return { fout: geenVerbinding(true) }
  }
  const c = controleerBewijs(antwoord.bewijs, m, publiek)
  const b = leesBijladen(antwoord.bijladen)

  return c ? { code: { ...c, bewijs: antwoord.bewijs, ...(b ? { bijladen: b } : {}) } } : { fout: klopt() }
}
/** The Claude account on this computer as a hash (never the e-mail address or the id itself): '' when there is none. */
export const account = (pad = join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json')) => {
  try {
    const u = JSON.parse(readFileSync(pad, 'utf8'))?.oauthAccount?.accountUuid

    return typeof u === 'string' && u ? createHash('sha256').update(`tokensaver-welkom|${u}`).digest('hex') : ''
  } catch {
    return ''
  }
}
/**
 * The welcome credit, once per computer and per account (the server keeps both). Returns { code: {id,usd,betaald,d,bewijs} }
 * or { fout, klaar: true when asking again will not help }.
 */
export const welkom = async ({ server = process.env.TOKENSAVER_SERVER || SERVER, publiek = PUBLIEK, m = machine(), a = account() } = {}) => {
  const r = await post(server, '/welkom', { machine: m, account: a })
  if (!r) return { fout: geenVerbinding() }
  if (!r.ok) return { fout: weigerde({ fout: r.o.fout, status: r.status }), ...(r.o.klaar === true ? { klaar: true } : {}) }
  const c = controleerBewijs(r.o.bewijs, m, publiek)

  return c ? { code: { ...c, bewijs: r.o.bewijs } } : { fout: klopt() }
}
/** What really counts on this computer: the stored codes with a good proof (with the signed amounts) and a good licence. */
export const alles = (tegoedTekst, licentieTekst, { publiek = PUBLIEK, m = machine() } = {}) => {
  const codes = []
  try {
    const t = JSON.parse(tegoedTekst)
    for (const c of Array.isArray(t?.codes) ? t.codes : []) {
      const g = c && typeof c.bewijs === 'string' ? controleerBewijs(c.bewijs, m, publiek) : null
      if (g && g.id === c.id && !codes.some(x => x.id === g.id)) codes.push(g)
    }
  } catch {
    // no credit file
  }
  let licentie = null
  try {
    const l = JSON.parse(licentieTekst)
    licentie = typeof l?.token === 'string' ? controleerLicentie(l.token, m, publiek) : null
  } catch {
    licentie = null
  }

  return { codes, licentie }
}

const lees = pad => {
  try {
    return readFileSync(pad, 'utf8')
  } catch {
    return ''
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [opdracht, a, b] = process.argv.slice(2)
  const klaar = (uit, fout) => {
    if (!uit) {
      process.stderr.write(`${fout ?? t('Ongeldige code.', 'Invalid code.')}\n`)
      process.exit(1)
    }
    process.stdout.write(`${JSON.stringify(uit)}\n`)
  }
  if (opdracht === 'check') klaar(controleer(a))
  else if (opdracht === 'machine') klaar({ machine: machine() })
  else if (opdracht === 'alles') klaar(alles(lees(a), lees(b)))
  else if (opdracht === 'activeer') activeer(a).then(r => klaar(r.code, r.fout))
  // always a JSON line, also when it did not work: the plugin reads why
  else if (opdracht === 'bijladen') bijladen(lees(a)).then(r => process.stdout.write(`${JSON.stringify(r)}\n`))
  else if (opdracht === 'stand' && (b === 'aan' || b === 'uit')) stand(lees(a), b === 'aan').then(r => process.stdout.write(`${JSON.stringify(r)}\n`))
  else if (opdracht === 'welkom') welkom().then(r => process.stdout.write(`${JSON.stringify(r)}
`))
  else klaar(null, 'Gebruik: node tegoed.mjs check|activeer <code> | alles <tegoed.json> <licentie.json> | bijladen <tegoed.json> | stand <tegoed.json> aan|uit | welkom | machine')
}
