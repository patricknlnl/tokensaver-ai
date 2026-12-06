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
  if (!b) return { fout: 'Automatisch bijladen staat niet aan op deze computer.', uit: true }
  const r = await post(server, '/bijladen', { abo: b.abo, machine: m, sleutel: b.sleutel })
  if (!r) return { fout: 'Geen verbinding met de server van tokensaver.ai.' }
  if (!r.ok) return { fout: typeof r.o.fout === 'string' ? r.o.fout : `De server weigerde (${r.status}).`, ...(r.o.uit === true ? { uit: true } : {}) }
  const c = controleerBewijs(r.o.bewijs, m, publiek)

  return c ? { code: { ...c, bewijs: r.o.bewijs } } : { fout: 'Het antwoord van de server klopt niet.' }
}
/** Turns automatic top-ups on or off at the server. Returns { aan } or { fout }. */
export const stand = async (tegoedTekst, aan, { server = process.env.TOKENSAVER_SERVER || SERVER, m = machine() } = {}) => {
  const b = bijladenUit(tegoedTekst)
  if (!b) return { fout: 'Automatisch bijladen is op deze computer niet bekend.' }
  const r = await post(server, '/bijladen/stand', { abo: b.abo, machine: m, sleutel: b.sleutel, aan })
  if (!r) return { fout: 'Geen verbinding met de server van tokensaver.ai.' }

  return r.ok && typeof r.o.aan === 'boolean' ? { aan: r.o.aan } : { fout: typeof r.o.fout === 'string' ? r.o.fout : `De server weigerde (${r.status}).` }
}
/**
 * Asks the server to bind the code to this computer. The same computer again is fine; another one is refused.
 * Returns { code: {id,usd,betaald,d,bewijs} } or { fout: text for the person }.
 */
export const activeer = async (code, { server = process.env.TOKENSAVER_SERVER || SERVER, publiek = PUBLIEK, m = machine() } = {}) => {
  if (!controleer(code, publiek)) return { fout: 'Ongeldige code. Kopieer hem in zijn geheel uit de mail, beginnend met ts1.' }
  let antwoord
  try {
    const r = await fetch(`${server.replace(/\/$/, '')}/activeer`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: String(code).trim(), machine: m }),
      signal: AbortSignal.timeout(15_000),
    })
    antwoord = await r.json().catch(() => ({}))
    if (!r.ok) return { fout: typeof antwoord.fout === 'string' ? antwoord.fout : `De server weigerde (${r.status}).` }
  } catch {
    return { fout: 'Geen verbinding met de server van tokensaver.ai. Probeer het zo nog eens.' }
  }
  const c = controleerBewijs(antwoord.bewijs, m, publiek)
  const b = leesBijladen(antwoord.bijladen)

  return c ? { code: { ...c, bewijs: antwoord.bewijs, ...(b ? { bijladen: b } : {}) } } : { fout: 'Het antwoord van de server klopt niet.' }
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
  if (!r) return { fout: 'Geen verbinding met de server van tokensaver.ai.' }
  if (!r.ok) return { fout: typeof r.o.fout === 'string' ? r.o.fout : `De server weigerde (${r.status}).`, ...(r.o.klaar === true ? { klaar: true } : {}) }
  const c = controleerBewijs(r.o.bewijs, m, publiek)

  return c ? { code: { ...c, bewijs: r.o.bewijs } } : { fout: 'Het antwoord van de server klopt niet.' }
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
      process.stderr.write(`${fout ?? 'Ongeldige code.'}\n`)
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
