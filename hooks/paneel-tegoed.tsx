// The Credit card of the Settings tab: balance, buying, codes, payout and top-up.
import type { EngineInterface } from 'claude-code'
import { abonnementStaat } from './abonnement'
import { dollar } from './geld'
import { aannameTekst } from './instel'
import { opTegoed, tegoedPad } from './krediet'
import { BETALEN_AAN, licentieTekst, moetBetalen, planVoor } from './licentie'
import { meldVeilig } from './map'
import { codeVan } from './opdracht'
import type { PaneelBouw } from './paneel-bouw'
import type { PaneelGegevens } from './paneel-gegevens'
import { PANEEL, zetPaneel } from './paneelstand'
import { STAFFEL } from './staffel'
import { t as tr } from './taal'
import { aandeelTekst, bijladenTekst, leesUitbetaalUit } from './tegoed'
import { voerCodeIn } from './welkom'

export function tegoedKaart($: EngineInterface, g: PaneelGegevens, b: PaneelBouw) {
  const { Box, lic, bron, dagNu, tegoedNu, usd, welkomNu, tegoedHier, isAangenomen, Text, koopKnop, Input, Button } = g
  const { kaartje, rij } = b

  return kaartje(
    tr('Tegoed', 'Credit'),
    <Box flexDirection="column">
      {/* nothing has to be paid for: one plain line, no credit or 5% that would suggest a charge */}
      {lic.betaald.length === 0 || !moetBetalen(lic, planVoor(bron, abonnementStaat.planNu)) ? (
        rij('t-licentie', tr('Nu', 'Now'), BETALEN_AAN && lic.betaald.length === 0 ? tr('je licentie zet alles open; er wordt niets afgeschreven', 'your licence opens everything; nothing is charged') : `${licentieTekst(lic, planVoor(bron, abonnementStaat.planNu), dagNu, tegoedNu)}${tr('; er wordt niets afgeschreven', '; nothing is charged')}`)
      ) : (
        <Box flexDirection="column">
          {rij('t-tegoed', tr('Tegoed', 'Credit'), usd(Math.max(0, tegoedNu)))}
          {welkomNu && rij('t-welkom', tr('Welkomsttegoed', 'Welcome credit'), tr(`${dollar(welkomNu.usd)}: hiermee staan de betaalde onderdelen aan`, `${dollar(welkomNu.usd)}: this turns the paid parts on`))}
          {rij('t-licentie', tr('Licentie', 'Licence'), licentieTekst(lic, planVoor(bron, abonnementStaat.planNu), dagNu, tegoedNu))}
          {rij('t-af', tr('Afschrijving', 'Charge'), tr(`${aandeelTekst(tegoedHier)} van de aantoonbare besparing`, `${aandeelTekst(tegoedHier)} of the provable saving`))}
          {isAangenomen && <Text dimColor>{aannameTekst(abonnementStaat.planNu)}</Text>}
        </Box>
      )}
      {BETALEN_AAN && (
        <Box flexDirection="column">
          <Box>
            {koopKnop('koop')}
            {/* the code is typed here, in the pane (the same as /tokensaver tegoed <code>): no prompt, so no sign-in. Without Input the button stays */}
            {Input ? (
              <Input
                key="code"
                label={tr('Code:', 'Code:')}
                placeholder={tr('plak je code', 'paste your code')}
                submitLabel={tr('activeren', 'activate')}
                onSubmit={async (value: string) => {
                  const code = codeVan(value)
                  if (!code) return
                  $.ui.toast(tr('Code wordt gecontroleerd…', 'Checking code…'))
                  $.ui.toast(await voerCodeIn($, code))
                  await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
                  meldVeilig($, 'actie', 'paneel', 'code')
                }}
              />
            ) : (
              <Button
                key="code"
                label={tr('Code invoeren', 'Enter code')}
                onPress={async () => {
                  // the same as /tokensaver credit <code> (tegoed in Dutch): the command is put ready in the prompt, the code is pasted behind it
                  await $.ui.close({ id: PANEEL }).catch(() => null)
                  const f = await $.prompt.fill({ text: tr('/tokensaver tegoed ', '/tokensaver credit '), mode: 'replace' }).catch(() => null)
                  if (!f?.isFilled) $.ui.toast(tr('Typ /tokensaver tegoed en plak je code erachter.', 'Type /tokensaver credit and paste your code after it.'))
                }}
              />
            )}
          </Box>
          <Text dimColor>{tr('Meer tegoed bij een groter bedrag', 'More credit for a larger amount')}:{' '}
            {STAFFEL.filter(([, b]) => b > 0)
              .map(([v, b]) => `${tr('vanaf', 'from')} $${v} +${Math.round(b * 100)}%`)
              .join(', ')}
            .
          </Text>
          {tegoedHier.ref && rij('t-ref', tr('Doorverwijzen', 'Refer'), tr(`https://tokensaver.ai/?ref=${tegoedHier.ref} — je krijgt 10% van elke storting als tegoed; verdiend ${usd(tegoedHier.verdiend ?? 0)}${(tegoedHier.wacht ?? 0) > 0 ? `; in afwachting ${usd(tegoedHier.wacht ?? 0)}` : ''}`, `https://tokensaver.ai/?ref=${tegoedHier.ref} — you get 10% of every deposit as credit; earned ${usd(tegoedHier.verdiend ?? 0)}${(tegoedHier.wacht ?? 0) > 0 ? `; pending ${usd(tegoedHier.wacht ?? 0)}` : ''}`))}
          {(tegoedHier.uitbetaalbaar ?? 0) > 0 && tegoedHier.aanvraag?.status !== 'aangevraagd' && (
            <Box>
              <Button
                key="uitbetaal"
                label={`${tr('Uitbetaling aanvragen', 'Request payout')} $${tegoedHier.uitbetaalbaar}`}
                onPress={async () => {
                  const pad = await tegoedPad($)
                  const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'uitbetaal', pad], { timeoutMs: 60_000 }).catch(() => null)
                  const u = r ? leesUitbetaalUit(r.stdout) : { fout: tr('Uitbetaling aanvragen kon niet starten.', 'Requesting a payout could not start.') }
                  if (!('aanvraag' in u)) {
                    $.ui.toast(`tokensaver.ai: ${u.fout}`)
                    return
                  }
                  const aanvraag = u.aanvraag
                  await opTegoed<null>($, x => ({ nieuw: { ...x, aanvraag }, uit: null }))
                  $.ui.toast(tr('Uitbetaling aangevraagd. Na controle hoor je het.', 'Payout requested. You will hear after the review.'))
                }}
              />
            </Box>
          )}
          {tegoedHier.aanvraag && rij('t-aanvraag', tr('Uitbetaling', 'Payout'), `$${usd(tegoedHier.aanvraag.usd)} · ${tegoedHier.aanvraag.status === 'aangevraagd' ? tr('aangevraagd', 'requested') : tegoedHier.aanvraag.status === 'goedgekeurd' ? tr('goedgekeurd', 'approved') : tr('geweigerd', 'refused')}`)}
          {tegoedHier.ref && <Text dimColor>{tr('Uitbetalen kan vanaf $100 vrijgekomen tegoed: hoogstens de helft, na controle.', 'Payout from $100 released credit: at most half, after review.')}</Text>}
          {rij('t-bijladen', tr('Automatisch bijladen', 'Automatic top-up'), bijladenTekst(tegoedHier.bijladen))}
          {tegoedHier.bijladen && (
            <Box>
              <Button
                key="bijladen"
                label={tegoedHier.bijladen.aan ? tr('Bijladen uitzetten', 'Turn top-up off') : tr('Bijladen aanzetten', 'Turn top-up on')}
                onPress={async () => {
                  const aan = !tegoedHier.bijladen?.aan
                  const pad = await tegoedPad($)
                  const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'stand', pad, aan ? 'aan' : 'uit'], { timeoutMs: 60_000 }).catch(() => null)
                  let o: { aan?: unknown; fout?: unknown } = {}
                  try {
                    o = JSON.parse(r?.stdout.trim() ?? '') as typeof o
                  } catch {
                    o = { fout: tr('Geen antwoord van de server van tokensaver.ai.', 'No answer from the tokensaver.ai server.') }
                  }
                  // off always works here, also without the server: this computer then no longer asks
                  const aanNu = typeof o.aan === 'boolean' ? o.aan : false
                  const zet = typeof o.aan === 'boolean' || !aan
                  const had = await opTegoed<boolean>($, x => {
                    if (!x.bijladen) return { nieuw: null, uit: false }
                    if (!zet) return { nieuw: null, uit: true }
                    const { fout: _weg, ...rest } = x.bijladen

                    return { nieuw: { ...x, bijladen: { ...rest, aan: aanNu } }, uit: true }
                  })
                  if (!had) return
                  if (typeof o.fout === 'string') $.ui.toast(aan ? o.fout : tr(`Uit op deze computer. ${o.fout}`, `Off on this computer. ${o.fout}`))
                  else $.ui.toast(aan ? tr('Automatisch bijladen staat aan.', 'Automatic top-up is on.') : tr('Automatisch bijladen staat uit.', 'Automatic top-up is off.'))
                }}
              />
            </Box>
          )}
        </Box>
      )}
    </Box>,
  )
}
