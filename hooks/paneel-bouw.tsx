// The building blocks every tab of the pane is made of: head, card, fold, points, rows and option buttons.
import type { EngineInterface, RenderChildren } from 'claude-code'
import { abonnementStaat } from './abonnement'
import { chatlijstStaat, deelKeuze } from './chatlijst'
import { BELEID, BETALEN_AAN, FUNCTIES, moetBetalen, planVoor } from './licentie'
import { map } from './map'
import type { PaneelGegevens } from './paneel-gegevens'
import { zetPaneel } from './paneelstand'
import { t as tr } from './taal'
import { BIJWERK } from './versie'
import { weerAan } from './zelfuit'

export function paneelBouw($: EngineInterface, g: PaneelGegevens) {
  const { Button, nu, taalNu, lic, bron, dagNu, tegoedNu, Box, Text, p, isUit, dezeVersie, tegoedKop, nieuweVersie, isAutoAan, autoKnop } = g

  const schrijf = async (naam: string, waarde: string) => {
    try {
      await $.fs.write(`${await map($)}/LeanMap/${naam}`, waarde)
      // a part a person puts on again starts a new week
      if (naam === 'kaartuit' && waarde !== '1') await weerAan($, 'kaart')
      if (naam === 'warmhouden' && waarde !== '0') await weerAan($, 'warm')
      if (naam === 'beeld' && waarde !== '0') await weerAan($, 'beeld')
    } catch {
      $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
    }
    await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
  }
  const stip = (isAan: boolean, label: string) => `${isAan ? '● ' : '○ '}${label}`
  const optie = (isAan: boolean, label: string) => ({ label: stip(isAan, label), variant: isAan ? ('primary' as const) : undefined, dimColor: !isAan })
  const keuze = (naam: 'hulpmodel' | 'hulpdenken', opties: readonly (readonly [string, string])[]) =>
    opties.map(([w, l]) => <Button key={`${naam}-${w || 'geen'}`} {...optie(nu[naam] === w, l)} onPress={() => schrijf(naam, w)} />)
  const tokens = (n: number) => {
    const komma = (x: string) => (taalNu === 'en' ? x : x.replace('.', ','))
    if (n >= 1e6) return `${komma((n / 1e6).toFixed(1))}${tr(' mln', 'M')}`
    if (n >= 10_000) return `${Math.round(n / 1000)}k`

    return n >= 1000 ? `${komma((n / 1000).toFixed(1))}k` : `${Math.round(n)}`
  }
  // free or with credit, straight from the licence rules (FUNCTIES and the licence that applies): no second list here
  const SLEUTEL_FUNCTIE: Record<string, string> = { kaart: 'kaart', warm: 'warmhouden', controle: 'eencontrole', denk: 'hulpdenken', uitbesteden: 'uitbesteden', hulpmodel: 'hulpmodel', beeld: 'beeld', toernooi: 'toernooi' }
  const etiket = (sleutel: string): string | null => {
    const f = SLEUTEL_FUNCTIE[sleutel]
    if (!f || !FUNCTIES.some(([n]) => n === f)) return null
    // what it costs everyone (the plugin's own rules), then whether it is open for this person (a licence or credit)
    if (!(BETALEN_AAN ? BELEID : lic).betaald.includes(f)) return tr('gratis', 'free')
    const isOpenHier = !lic.betaald.includes(f) || !moetBetalen(lic, planVoor(bron, abonnementStaat.planNu)) || (lic.open.includes(f) && (lic.tot === '' || dagNu <= lic.tot)) || tegoedNu > 0
    return isOpenHier ? tr('met tegoed · open voor jou', 'with credit · open for you') : tr('met tegoed', 'with credit')
  }
  // a card that stays open: the title and what is in it
  const kaartje = (titel: string, inhoud: RenderChildren, kleur?: 'success' | 'warning') => (
    <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor={kleur} borderDimColor={!kleur} paddingX={1}>
      <Text bold color={kleur}>{titel}</Text>
      {inhoud}
    </Box>
  )
  // a row that folds: one line with the title on the left and its value now on the right (after the free/credit tag on the settings
  // tab); when open, the content below it, indented. No border around a closed row, so a narrow pane wraps it neatly.
  const klap = (sleutel: string, titel: string, stand: string, inhoud: RenderChildren) => {
    const isOpen = (p.uitleg ?? []).includes(sleutel)
    const tag = p.tab === 'instellingen' ? etiket(sleutel) : null

    return (
      <Box key={`klap-${sleutel}`} flexDirection="column">
        <Box flexDirection="row" flexWrap="wrap" columnGap={2} justifyContent="space-between">
          <Button
            key={`uitleg-${sleutel}`}
            plain
            label={`${isOpen ? '▾' : '▸'} ${titel}`}
            onPress={async () => void (await zetPaneel($, q => ({ ...q, uitleg: isOpen ? (q.uitleg ?? []).filter(k => k !== sleutel) : [...(q.uitleg ?? []), sleutel] })))}
          />
          {stand !== '' || tag ? (
            <Box columnGap={1}>
              {tag ? <Text dimColor>{` [${tag}]`}</Text> : null}
              {stand !== '' ? <Text bold>{stand}</Text> : null}
            </Box>
          ) : null}
        </Box>
        {isOpen ? (
          <Box flexDirection="column" paddingLeft={2} marginBottom={1}>
            {inhoud}
          </Box>
        ) : null}
      </Box>
    )
  }
  // an explanation as points: a short bold heading, its text in the normal colour under it, a blank line between points
  const punten = (lijst: [string, string | RenderChildren][]) => (
    <Box flexDirection="column" marginTop={1}>
      {lijst.map(([kopje, tekst], i) => (
        <Box key={`punt-${i}`} flexDirection="column" marginTop={i > 0 ? 1 : 0}>
          <Text bold>{kopje}</Text>
          {typeof tekst === 'string' ? <Text>{tekst}</Text> : <Box flexDirection="column">{tekst}</Box>}
        </Box>
      ))}
    </Box>
  )
  const rij = (sleutel: string, links: string, rechts: string) => (
    <Box key={sleutel}>
      <Box width={24}>
        <Text dimColor>{links}</Text>
      </Box>
      <Text>{rechts}</Text>
    </Box>
  )
  const TABS = [
    ['overzicht', tr('Overzicht', 'Overview')],
    ['instellingen', tr('Instellingen', 'Settings')],
    ['verbruik', tr('Verbruik en prijzen', 'Usage and prices')],
    ['delen', tr('Chats delen', 'Share chats')],
  ] as const
  const kop = (
    <Box flexDirection="column">
      {/* narrow pane: the name and the version each stay whole, the version goes to the next line when it does not fit */}
      <Box justifyContent="space-between" flexWrap="wrap" columnGap={1}>
        <Box gap={1} flexShrink={0}>
          <Text color={isUit ? 'inactive' : 'success'}>●</Text>
          <Text bold>tokensaver.ai</Text>
          <Text dimColor>{isUit ? tr('staat uit', 'is off') : tr('staat aan', 'is on')}</Text>
        </Box>
        <Text dimColor>{dezeVersie ? tr(`versie ${dezeVersie}`, `version ${dezeVersie}`) : ''}</Text>
      </Box>
      {/* the credit on a line of its own: beside the name it broke into pieces in a narrow pane */}
      {tegoedKop && (
        <Box>
          <Text>{tegoedKop}</Text>
        </Box>
      )}
      {nieuweVersie && (
        <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor="warning" paddingX={1}>
          <Text color="warning">{nieuweVersie}</Text>
          <Box gap={1}>
            {!isAutoAan && autoKnop}
            <Button
              key="bijwerken"
              label={tr('Kopieer de opdracht om bij te werken', 'Copy the command to update')}
              onPress={async () => {
                const isGekopieerd = await $.ui.copy({ text: BIJWERK }).then(() => true, () => false)
                $.ui.toast(isGekopieerd ? tr('Gekopieerd. Plak het in een terminal en start Claude Code daarna opnieuw.', 'Copied. Paste it in a terminal, then restart Claude Code.') : tr(`Typ in een terminal: ${BIJWERK}`, `Type in a terminal: ${BIJWERK}`))
              }}
            />
          </Box>
        </Box>
      )}
      <Box marginTop={1} columnGap={1} flexWrap="wrap">
        {TABS.map(([t, l]) => (
          <Button key={`tab-${t}`} {...optie(p.tab === t, l)} onPress={async () => {
            if (t === 'delen') {
              // the old list stays on screen and is read again in the background
              if (chatlijstStaat.deelLijst) chatlijstStaat.deelLijst = { ...chatlijstStaat.deelLijst, t: 0 }
              chatlijstStaat.deelMeer = false
              chatlijstStaat.deelZoek = ''
              deelKeuze.clear()
              chatlijstStaat.deelNeem = null
              chatlijstStaat.deelKoppel = false
            }
            await zetPaneel($, q => ({ ...q, tab: t }))
          }} />
        ))}
      </Box>
    </Box>
  )

  return { kop, kaartje, klap, optie, schrijf, punten, keuze, tokens, rij }
}

export type PaneelBouw = ReturnType<typeof paneelBouw>
