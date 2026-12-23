// Merges the counters of the old terminal folder into the shared folder, once.
import type { EngineInterface } from 'claude-code'
import { accountId, accountStaat, eigen } from './account'
import { logRegel } from './dagboek'
import { isBoek, leegBoek, voegSamen } from './instel'
import { map, pakketVan } from './map'
import { isSchade, leegSchade, voegSchade } from './schade'
import { versieVan } from './schrijf'
import { leegSpaar, schoonSpaar, voegSpaar } from './spaar'

// Terminal chats wrote their counters to the plain LeanMap folder before the Store app's copy was used. Those counters are added once into
// the package copy, by voegOudeMapSamen below. Nothing in the plain folder is changed.
let samenKlaar = false
// After a read that failed: is the file not there (true), or there but busy or broken (false)? Asked with stat, as map does: its
// answer for a missing path is documented (` failed: ENOENT` last); what a failed read says is not. A stat that fails otherwise: not missing.
function isWeg($: EngineInterface, pad: string) {
  return $.fs.stat(pad).then(
    () => false,
    no => /ENOENT$/.test(String((no as Error)?.message ?? '')),
  )
}
const leesBoekTekst = <B,>(t: string, geldig: (o: unknown) => B | null): B | null => {
  try {
    return geldig(JSON.parse(t))
  } catch {
    return null
  }
}
// One source file, merged into its target once. The marker file in the package folder is the guard. Its states: missing (never tried),
// 'opnieuw' (source or target could not be read whole: try again), 'bezig <ms>-<random>' (a chat claimed it and has not written the
// target yet), 'schrijft' (the target is being written), 'klaar'. The claim is a versioned write: of two chats starting together one
// alone gets it (a plain write and reading it back let both through). A 'bezig' older than ten minutes is of a chat that stopped before
// it wrote anything, and is taken over; a 'schrijft' that stays is never tried again, because the sum may already be in the target.
// Returns true when the source is done.
const BEZIG_OUD = 10 * 60_000
async function samenEen<B>($: EngineInterface, p: { wat: 'bespaard' | 'schade' | 'verbruik'; bron: string; doel: string; merk: string; geldig: (o: unknown) => B | null; leeg: () => B; voeg: (a: B, b: B) => B }): Promise<boolean> {
  const mv = await versieVan($, p.merk)
  if (mv === null) return false
  const nu = mv === 0 ? '' : await $.fs.read(p.merk).catch(() => null)
  if (nu === null) return false
  if (nu === 'klaar') return true
  const sinds = /^bezig (\d+)-/.exec(nu)
  const isOud = sinds !== null && (await $.clock.now()) - Number(sinds[1]) > BEZIG_OUD
  if (mv !== 0 && nu !== 'opnieuw' && !isOud) return false
  const claim = await $.fs.write(p.merk, `bezig ${await $.clock.now()}-${Math.random()}`, { ifVersion: mv })
  if (!claim.isSet) return false
  const nieuw = async (uit: 'opnieuw' | 'geen' | 'klaar') => {
    await $.fs.write(p.merk, uit === 'geen' ? 'klaar' : uit)
    await logRegel($, { k: 'samen', wat: p.wat, uit })

    return uit !== 'opnieuw'
  }
  let bron: string
  try {
    bron = await $.fs.read(p.bron)
  } catch {
    return nieuw((await isWeg($, p.bron)) ? 'geen' : 'opnieuw')
  }
  const erbij = leesBoekTekst(bron, p.geldig)
  if (!erbij) return nieuw('opnieuw')
  // the target as it stands now; it is written only if it still stands so, or a booking another chat made meanwhile would be written over
  const dv = await versieVan($, p.doel)
  if (dv === null) return nieuw('opnieuw')
  const oud = dv === 0 ? p.leeg() : leesBoekTekst(await $.fs.read(p.doel).catch(() => ''), p.geldig)
  if (!oud) return nieuw('opnieuw')
  await $.fs.write(p.merk, 'schrijft')
  const w = await $.fs.write(p.doel, JSON.stringify(p.voeg(oud, erbij)), { ifVersion: dv })

  return nieuw(w.isSet ? 'klaar' : 'opnieuw')
}
// Runs at most once per process, once every source is done. Any error is swallowed: the next start tries again, the markers keep it from counting twice.
export async function voegOudeMapSamen($: EngineInterface): Promise<void> {
  if (samenKlaar) return
  try {
    const lokaal = await $.env.get('LOCALAPPDATA')
    if (!lokaal || (await map($)) !== pakketVan(lokaal)) return
    const pak = `${pakketVan(lokaal)}/LeanMap`
    const plat = `${lokaal}/LeanMap`
    // Windows shows the package's own files under the plain path too when this process runs inside the Store app. Then both folders are one
    // copy and a merge would count every counter twice: write a fresh value to the package, read it back under the plain path, and stop when it matches.
    // The probe has a name of its own (another chat starting now would write over a shared one) and is taken away again. A read that
    // failed for another reason than "not there" says nothing: then nothing is merged and the next start asks again.
    const proef = `${await $.clock.now()}-${Math.random()}`
    const naam = `samen-proef-${proef}`
    await $.fs.write(`${pak}/${naam}`, proef)
    const terug = await $.fs.read(`${plat}/${naam}`).catch(async () => ((await isWeg($, `${plat}/${naam}`)) ? '' : null))
    await $.fs.remove(`${pak}/${naam}`).catch(() => undefined)
    if (terug === null) return
    if (terug === proef) {
      samenKlaar = true

      return
    }
    // The plain folder's per-account files: the suffix the plain folder gives this account, from the plain eigenaar (read only, never written).
    // Busy is not known to be this account's, so nothing is merged then.
    const id = await accountId($)
    let bronAchter = ''
    if (id) {
      const wie = await $.fs.read(`${plat}/eigenaar`).then(
        t => t.trim(),
        async () => ((await isWeg($, `${plat}/eigenaar`)) ? '' : null),
      )
      if (wie === null) return
      if (/^[0-9a-f]{16}$/.test(wie) && wie !== id) bronAchter = `-a${id}`
    }
    // The package's own suffix, as eigen gives it. When eigenaar is busy, eigen leaves eigenNu unset: no marker is written, and the next start tries again.
    const doelAchter = await eigen($)
    if (accountStaat.eigenNu === undefined) return
    // the marker is named after the source's account: '' (the file without suffix) is 'geen'
    const merk = bronAchter ? bronAchter.slice(2) : 'geen'
    const alles = [
      await samenEen($, {
        wat: 'bespaard',
        bron: `${plat}/bespaard${bronAchter}.json`,
        doel: `${pak}/bespaard${doelAchter}.json`,
        merk: `${pak}/samen-bespaard-${merk}`,
        geldig: schoonSpaar,
        leeg: leegSpaar,
        voeg: voegSpaar,
      }).catch(() => false),
      await samenEen($, {
        wat: 'schade',
        bron: `${plat}/schade${bronAchter}.json`,
        doel: `${pak}/schade${doelAchter}.json`,
        merk: `${pak}/samen-schade-${merk}`,
        geldig: o => (isSchade(o) ? o : null),
        leeg: leegSchade,
        voeg: voegSchade,
      }).catch(() => false),
      await samenEen($, {
        wat: 'verbruik',
        bron: `${plat}/verbruik${bronAchter}.json`,
        doel: `${pak}/verbruik${doelAchter}.json`,
        merk: `${pak}/samen-verbruik${merk === 'geen' ? '' : `-${merk}`}`,
        geldig: o => (isBoek(o) ? o : null),
        leeg: leegBoek,
        voeg: voegSamen,
      }).catch(() => false),
    ]
    if (alles.every(Boolean)) samenKlaar = true
  } catch {
    // never reaches the chat: the next start tries again
  }
}
