// The hook that draws the band above the prompt.
import type { On } from 'claude-code'
import { lees, leesUit } from './aanuit'
import { balk, leesTelstand } from './balk'
import { overnameStaat } from './overname'
import { geenPaneel, openPaneel } from './paneelstand'
import { meldVeilig } from './map'
import { totStop } from './rij'
import { zet } from './schakel'
import { t as tr } from './taal'

export const haakBalk = (on: On): void => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => totStop(next.signal, async () => {
    if (e.props.hasSurvey) return next(e)
    const isUit = await leesUit($)
    const x = await leesTelstand($)
    const { Box, Button, Progress, Text } = $.ui.resolve(e)
    const o = overnameStaat.overname
    const voortgang = o ? (
      <Box flexDirection="column">
        <Text bold>{`${tr('Chat wordt overgenomen', 'Taking over chat')} ${o.titel}`}</Text>
        <Progress
          label={tr('Chat overnemen', 'Taking over chat')}
          value={o.gelezen + (o.klaar ? 1 : 0)}
          max={o.paden.length + 1}
          valueText={tr(`${o.gelezen + (o.klaar ? 1 : 0)} van ${o.paden.length + 1}`, `${o.gelezen + (o.klaar ? 1 : 0)} of ${o.paden.length + 1}`)}
        />
      </Box>
    ) : null

    return (
      // In a narrow terminal the row was squeezed: the name broke into three lines and the texts ran through each other. Now the
      // name stays whole and what does not fit goes to the next line.
      <Box flexDirection="column">
      {voortgang}
      <Box gap={1} alignItems="center" flexWrap="wrap">
        <Box gap={1} flexShrink={0}>
          <Text color={isUit ? 'inactive' : 'success'}>●</Text>
          <Text bold>tokensaver.ai</Text>
        </Box>
        <Text dimColor>{balk(isUit, x)}</Text>
        <Button
          key="wissel"
          plain
          dimColor
          label={isUit ? tr('Zet aan', 'Turn on') : tr('Zet uit', 'Turn off')}
          onPress={async () => {
            try {
              await zet($, !(await lees($)))
            } catch {
              $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
            }
          }}
        />
        <Button key="instellingen" plain dimColor label={tr('Instellingen', 'Settings')} onPress={async () => void ((await openPaneel($).catch(() => null))?.isPlaced || $.ui.toast(geenPaneel()))} />
      </Box>
      </Box>
    )
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'ui.balk', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
