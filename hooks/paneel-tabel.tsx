// The Advanced fold of the Settings tab: every setting of the table (tabel.ts), with its value now.
import type { EngineInterface } from 'claude-code'
import { leesTabel } from './keuzes'
import type { PaneelBouw } from './paneel-bouw'
import type { PaneelGegevens } from './paneel-gegevens'
import { t as tr } from './taal'
import { berekenMet, instellingen, leesEigen, regelsIngebouwd, waardeFout, wisEigen, zetEigen } from './tabel'
import type { Waarde } from './tabel'

export function tabelKlap($: EngineInterface, g: PaneelGegevens, b: PaneelBouw) {
  const { taalNu, tabel, Button, Input, Box, Text } = g
  const { schrijf, optie, klap, punten } = b

  // Geavanceerd: every setting of the table, with its value for this program and model. A value is written as an own rule for them
  // (the same write as the other settings, then the table is read again); 'Terug naar standaard' takes the setting's key out of it.
  const tabelZegt = (v: unknown) => (typeof v === 'boolean' ? tr(v ? 'aan' : 'uit', v ? 'on' : 'off') : typeof v === 'number' && taalNu !== 'en' ? String(v).replace('.', ',') : String(v))
  const tabelSchrijf = async (sleutel: string, nieuw: Waarde | null) => {
    const { prog, model, tekst } = tabel
    if (!model) return $.ui.toast(tr('Er is nog geen model bekend: stuur eerst een bericht.', 'No model is known yet: send a message first.'))
    if (nieuw === null) {
      const zonder = wisEigen(sleutel, prog, model, tekst)
      if (zonder === tekst) return
      await schrijf('tabel.json', zonder)
    } else {
      if (waardeFout(sleutel, nieuw) !== null) return $.ui.toast(tr('Niet opgeslagen: die waarde mag niet.', 'Not saved: that value is not allowed.'))
      const eigen = leesEigen(tekst).find(r => r.programma === prog && r.model === model.toLowerCase())
      await schrijf('tabel.json', zetEigen({ programma: prog, model, waarden: { ...(eigen?.waarden ?? {}), [sleutel]: nieuw } }, tekst))
    }
    await leesTabel($).catch(() => undefined)
  }
  const tabelRij = (sleutel: string) => {
    const s = instellingen()[sleutel]
    const nu = berekenMet(sleutel, tabel.model, tabel.prog, [regelsIngebouwd, leesEigen(tabel.tekst)])
    const standaard = berekenMet(sleutel, tabel.model, tabel.prog, [regelsIngebouwd])
    const knoppen =
      s.soort === 'aan' ? (
        [
          <Button key={`${sleutel}-aan`} {...optie(nu === true, tr('aan', 'on'))} onPress={() => tabelSchrijf(sleutel, true)} />,
          <Button key={`${sleutel}-uit`} {...optie(nu === false, tr('uit', 'off'))} onPress={() => tabelSchrijf(sleutel, false)} />,
        ]
      ) : s.soort === 'keuze' ? (
        (s.keuzes ?? []).map(w => <Button key={`${sleutel}-${w}`} {...optie(nu === w, w)} onPress={() => tabelSchrijf(sleutel, w)} />)
      ) : Input ? (
        <Input
          key={`${sleutel}-veld`}
          label={tr('Nieuwe waarde:', 'New value:')}
          placeholder={tabelZegt(nu)}
          submitLabel={tr('zet', 'set')}
          onSubmit={async (value: string) => {
            const t = value.trim()
            if (t === '') return
            await tabelSchrijf(sleutel, s.soort === 'getal' ? Number(t.replace(',', '.')) : t)
          }}
        />
      ) : s.soort === 'getal' ? (
        [
          <Button key={`${sleutel}-min`} label="−10%" onPress={() => tabelSchrijf(sleutel, Number((Number(nu) * 0.9).toPrecision(6)))} />,
          <Button key={`${sleutel}-plus`} label="+10%" onPress={() => tabelSchrijf(sleutel, Number((Number(nu) * 1.1).toPrecision(6)))} />,
        ]
      ) : null
    return (
      <Box key={`adv-${sleutel}`} flexDirection="column" marginTop={1}>
        <Text bold>{sleutel}</Text>
        <Text dimColor>{tr(s.uitlegNl ?? s.uitleg, s.uitleg)}</Text>
        <Text>
          {tr('Nu', 'Now')}: {tabelZegt(nu)}
          {nu !== standaard ? tr(`; standaard ${tabelZegt(standaard)}`, `; default ${tabelZegt(standaard)}`) : ''}
        </Text>
        <Box columnGap={1} flexWrap="wrap">
          {knoppen}
          <Button key={`${sleutel}-standaard`} plain dimColor label={tr('Terug naar standaard', 'Back to default')} onPress={() => tabelSchrijf(sleutel, null)} />
        </Box>
      </Box>
    )
  }

  return klap(
    'geavanceerd',
    tr('Geavanceerd', 'Advanced'),
    '',
    <Box flexDirection="column">
      {punten([
        [tr('Wat het doet', 'What it does'), tr('Alle instellingen van de tabel voor dit programma en model.', 'All settings of the table for this program and model.')],
        [tr('Wijzigen', 'Changing'), tr('Een wijziging geldt alleen hier; "Terug naar standaard" haalt haar weg.', 'A change applies here only; "Back to default" removes it.')],
      ])}
      {[...new Set(Object.values(instellingen()).map(s => s.groep))].map(g => {
        const sleutels = Object.keys(instellingen()).filter(k => instellingen()[k].groep === g)

        return klap(
          `adv-${g}`,
          (({ beeld: tr('Beeld', 'Image'), uitvoer: tr('Uitvoer', 'Output'), samenvatting: tr('Samenvatting', 'Summary'), keten: tr('Keten', 'Chain'), warmhouden: tr('Warmhouden', 'Keep warm'), kaart: tr('Kaart', 'Map'), model: tr('Model', 'Model') } as Record<string, string>)[g] ?? g),
          tr(`${sleutels.length} ${sleutels.length === 1 ? 'instelling' : 'instellingen'}`, `${sleutels.length} ${sleutels.length === 1 ? 'setting' : 'settings'}`),
          <Box flexDirection="column">{sleutels.map(k => tabelRij(k))}</Box>,
        )
      })}
    </Box>,
  )
}
