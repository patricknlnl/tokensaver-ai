// Credit that comes in: the welcome credit at the first start, and a code the person types.
import type { EngineInterface } from 'claude-code'
import { abonnementStaat, leesBron } from './abonnement'
import { dollar } from './geld'
import { echt, leesTegoedHier, leesTegoedRuw, licentie, licentiePad, opTegoed, tegoedPad, wijzigTegoed } from './krediet'
import { BETALEN_AAN, moetBetalen, planVoor } from './licentie'
import { map } from './map'
import { openWeg } from './open'
import { neemStand, tegoedNode } from './server'
import { t as tr } from './taal'
import { leesBijladenUit, leesCodeUit, leesStandUit, leesWelkomUit, saldo, voegCode } from './tegoed'
import type { StandFout, StandUit } from './tegoed'

// The welcome credit: once per computer and Claude account (the server keeps both), asked by itself when something here has to be
// paid for and there is neither credit nor a code. LeanMap/welkom marks that it was had or refused for good; a lost connection tries
// again at the next start.
let welkomBezig = false

// Shared with other files: read and set as welkomStaat.<name>.
export const welkomStaat = {
  // The balance and welcome asked at the start of a session, still on its way: the first message of a fresh install waits for it
  // (at most TEGOED_WACHT_MS), since the server's signed texts (teksten.json) and the credit that opens the paid parts come with it.
  // 7 s, not 10: the whole turn.complete hook has a 10 s budget, and a wait of the full 10 s would use all of it.
  tegoedStart: null as Promise<unknown> | null,
}

const TEGOED_WACHT_MS = 7_000
export async function wachtOpTegoedStart($: EngineInterface) {
  const p = welkomStaat.tegoedStart
  if (!p) return
  await Promise.race([p, $.clock.sleep(TEGOED_WACHT_MS).catch(() => undefined)])
}
export async function vraagWelkom($: EngineInterface) {
  if (!BETALEN_AAN || welkomBezig) return
  const merk = `${await map($)}/LeanMap/welkom`
  // the account model: the server says whether this account had its welcome credit; only then and without credit it is asked
  const v2 = await leesTegoedHier($)
  if (v2.v === 2) {
    if (v2.welkom !== false || !v2.stand || saldo(v2) > 0) return
    const l2 = await licentie($)
    if (!moetBetalen(l2, planVoor(await leesBron($).catch(() => ''), abonnementStaat.planNu))) return
    welkomBezig = true
    try {
      const u = await tegoedNode($, 'welkom', await tegoedPad($))
      if (u.stand !== undefined) {
        await neemStand($, u as StandUit, x => ({ ...x, welkom: true }))
        const na = saldo(await leesTegoedHier($))
        if (na > 0) $.ui.toast(tr(`tokensaver.ai: welkomsttegoed ${dollar(na)}: hiermee staan de betaalde onderdelen aan.`, `tokensaver.ai: welcome credit ${dollar(na)}: this turns the paid parts on.`))
      } else if ((u as StandFout).klaar) await wijzigTegoed($, x => (x.v === 2 ? { ...x, welkom: true } : null))
    } finally {
      welkomBezig = false
    }
    return
  }
  if (await $.fs.read(merk).then(() => true, () => false)) return
  const l = await licentie($)
  if (!moetBetalen(l, planVoor(await leesBron($).catch(() => ''), abonnementStaat.planNu))) return
  if ((await leesTegoedRuw($)).codes.length > 0) return
  welkomBezig = true
  try {
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'welkom'], { timeoutMs: 60_000 }).catch(() => null)
    if (!r) return
    const u = leesWelkomUit(r.stdout)
    if ('code' in u) {
      await wijzigTegoed($, x => {
        const v = voegCode(x, u.code)

        return v.nieuw ? v.tegoed : null
      })
      await $.fs.write(merk, '1')
      openWeg()
      $.ui.toast(tr(`tokensaver.ai: welkomsttegoed ${dollar(u.code.usd)}: hiermee staan de betaalde onderdelen aan.`, `tokensaver.ai: welcome credit ${dollar(u.code.usd)}: this turns the paid parts on.`))
    } else if (u.klaar) await $.fs.write(merk, '0')
  } finally {
    welkomBezig = false
  }
}
// The code of /tokensaver tegoed <code> and of the settings pane: activated for this computer; the answer is the text to show.
export async function voerCodeIn($: EngineInterface, code: string): Promise<string> {
  try {
    const t = await leesTegoedHier($)
    // a licence from the seller (tl1...): kept only when it is signed for this computer
    if (/^tl1\./.test(code)) {
      const was = await $.fs.read(await licentiePad($)).catch(() => '')
      await $.fs.write(await licentiePad($), JSON.stringify({ token: code }))
      openWeg()
      if ((await echt($))?.licentie) return tr('Licentie geactiveerd.', 'Licence activated.')
      await $.fs.write(await licentiePad($), was)
      openWeg()

      return tr('Deze licentie is niet geldig op deze computer.', 'This licence is not valid on this computer.')
    }
    // the server binds the code to this computer and signs that; another computer is refused
    const ruwNu = await leesTegoedRuw($)
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'activeer', code, ...(ruwNu.v === 2 ? [await tegoedPad($)] : [])], { timeoutMs: 30_000 })
    const c = r.exitCode === 0 ? leesCodeUit(r.stdout) : null
    if (!c?.bewijs) return r.stderr.trim() || tr('Deze code is niet geldig.', 'This code is not valid.')
    // the account model: the credit is on the account now; the answer brings the new balance
    const st = ruwNu.v === 2 ? leesStandUit(r.stdout) : null
    if (st && st.stand !== undefined) {
      const bl2 = leesBijladenUit(r.stdout)
      const isNieuw = !/"nieuw":false/.test(r.stdout)
      await neemStand($, st as StandUit, x => {
        const metCode = voegCode(x, { id: c.id, usd: c.usd, betaald: c.betaald, d: c.d }).tegoed
        return bl2 ? { ...metCode, bijladen: bl2 } : metCode
      })
      const som = dollar(saldo(await leesTegoedHier($)))
      const auto2 = bl2
        ? tr(` Automatisch bijladen staat aan: ${dollar(bl2.bedrag)} erbij zodra je tegoed onder ${dollar(bl2.onder)} komt, hoogstens ${dollar(bl2.maand)} per maand. Uitzetten kan in de instellingen.`, ` Automatic top-up is on: ${dollar(bl2.bedrag)} is added when your credit drops below ${dollar(bl2.onder)}, at most ${dollar(bl2.maand)} a month. You can turn it off in the settings.`)
        : ''
      if (!isNieuw) return tr(`Deze code staat al op je account. Tegoed: ${som}.${auto2}`, `This code is already on your account. Credit: ${som}.${auto2}`)

      return tr(
        `Tegoed toegevoegd: ${dollar(c.usd)}${c.usd > c.betaald ? ` (betaald ${dollar(c.betaald)}, de rest is korting)` : ''}. Totaal tegoed op je account: ${som}.${auto2}`,
        `Credit added: ${dollar(c.usd)}${c.usd > c.betaald ? ` (paid ${dollar(c.betaald)}, the rest is a discount)` : ''}. Total credit on your account: ${som}.${auto2}`,
      )
    }
    // bought with automatic top-ups: the server handed out this computer's right to ask for them
    const bl = leesBijladenUit(r.stdout)
    const auto = bl
      ? tr(
          ` Automatisch bijladen staat aan: ${dollar(bl.bedrag)} erbij zodra je tegoed onder ${dollar(bl.onder)} komt, hoogstens ${dollar(bl.maand)} per maand. Uitzetten kan in de instellingen.`,
          ` Automatic top-up is on: ${dollar(bl.bedrag)} is added when your credit drops below ${dollar(bl.onder)}, at most ${dollar(bl.maand)} a month. You can turn it off in the settings.`,
        )
      : ''
    // The code goes into the file as it is now: what another chat took off while the server was asked stays. A file that became
    // an account file meanwhile goes back to the form this code was activated for, as before: the next start moves the code.
    const isNieuw = await opTegoed<boolean>($, x => {
      const v = voegCode(x.v === 1 ? x : ruwNu, c)
      if (!v.nieuw && !bl) return { nieuw: null, uit: false }

      return { nieuw: bl ? { ...v.tegoed, bijladen: bl } : v.tegoed, uit: v.nieuw }
    })
    if (!isNieuw) return tr(`Deze code staat al op deze computer. Tegoed: ${dollar(saldo(t))}.${auto}`, `This code is already on this computer. Credit: ${dollar(saldo(t))}.${auto}`)
    openWeg()

    const totaal = dollar(saldo(await leesTegoedHier($)))

    return tr(
      `Tegoed toegevoegd: ${dollar(c.usd)}${c.usd > c.betaald ? ` (betaald ${dollar(c.betaald)}, de rest is korting)` : ''}. Totaal tegoed: ${totaal}.${auto}`,
      `Credit added: ${dollar(c.usd)}${c.usd > c.betaald ? ` (paid ${dollar(c.betaald)}, the rest is a discount)` : ''}. Total credit: ${totaal}.${auto}`,
    )
  } catch {
    return tr('Het tegoed toevoegen is niet gelukt.', 'Adding the credit did not work.')
  }
}
