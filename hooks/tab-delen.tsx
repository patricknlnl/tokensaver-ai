// The Share chats tab of the pane: pick a chat and continue or merge it here.
import type { EngineInterface } from 'claude-code'
import { leesAbo } from './abonnement'
import { eigenAccount, isMeerAccounts, leesAccounts } from './account'
import { leesSpaarAnderen } from './anderen'
import { DEEL_KORT, chatlijstStaat, deelKeuze, leesSamen, opent, schrijfSamen, zorgDeelLijst } from './chatlijst'
import { bronRegel, neemTekst, samenRegel, samenTekst, sessieNaam, uitlegRegels } from './deel'
import type { Deelchat } from './deel'
import { koppelRegel, leesKoppels } from './koppel'
import type { PaneelBouw } from './paneel-bouw'
import type { PaneelGegevens } from './paneel-gegevens'
import { zetPaneel } from './paneelstand'
import { t as tr } from './taal'

export async function tabDelen($: EngineInterface, g: PaneelGegevens, b: PaneelBouw) {
  const { p, Box, Button, Text, Input } = g
  const { optie, kop, klap } = b

  // the other accounts' books, and at least two once a second account has left its mark here (it may have no book yet)
  const aantal = Math.max(1 + (await leesSpaarAnderen($).catch(() => [])).length, (await isMeerAccounts($).catch(() => false)) ? 2 : 1)
  const abo = await leesAbo($)
  // Walking every chat folder takes seconds on a full disk, and the panel draws again on every click: the list is kept
  // until this tab is opened again, or for two minutes.
  const dl = zorgDeelLijst($)
  const lijst = dl.chats
  // the accounts: this one by its email, the others by the folder the app keeps their chats in (email from accounts.json, when known)
  const eigenAcc = await eigenAccount($)
  const accEmails = await leesAccounts($)
  const anderAccs = dl.accs.filter(a => a !== eigenAcc.uuid)
  // the merge marks, read per draw (a small file); null when it could not be read: then no marks are drawn
  const samen = (await leesSamen($)) ?? []
  // the chats that work together (LeanMap/koppels.json), read per draw: id8 -> the partner's title, or its id8
  const koppelVan = new Map<string, string>()
  for (const p of await leesKoppels($)) {
    if (typeof p?.a !== 'string' || typeof p?.b !== 'string') continue
    koppelVan.set(p.a.slice(0, 8), p.t || p.b.slice(0, 8))
    koppelVan.set(p.b.slice(0, 8), p.a.slice(0, 8))
  }
  const zoek = chatlijstStaat.deelZoek.trim().toLowerCase()
  const past = (c: Deelchat) => !zoek || `${c.titel} ${c.id8}`.toLowerCase().includes(zoek)
  const anderen = lijst.filter(c => c.isAnder === true && past(c))
  const overig = lijst.filter(c => c.isAnder !== true && past(c))
  // while searching every hit shows; otherwise the first DEEL_KORT until Show all
  const kort = (l: Deelchat[]) => (chatlijstStaat.deelMeer || zoek ? l : l.slice(0, DEEL_KORT))
  // a chat that took part in a merge gets a dim mark; a hover on it reveals one dim line with the merge
  const kiesKnop = (c: Deelchat) => {
    const regel = samenRegel(samen, c.id8)
    const groep = `deel-${c.id8}`
    const partner = koppelVan.get(c.id8)
    const koppelGroep = `deel-koppel-${c.id8}`
    return (
      <Box key={`deel-rij-${c.id8}`} flexDirection="column">
        <Box flexDirection="row">
          <Button
            key={`deel-kies-${c.id8}`}
            {...optie(deelKeuze.has(c.id8), c.titel || c.id8)}
            onPress={async () => {
              // one chat at a time: a click on another one moves the choice
              // and at once the second step: a new chat here, or merge with a chat here (not for the chat that is open)
              const was = deelKeuze.has(c.id8)
              deelKeuze.clear()
              if (!was) deelKeuze.add(c.id8)
              const open8 = (await $.session.id().catch(() => '')).slice(0, 8)
              chatlijstStaat.deelNeem = !was && c.id8 !== open8 ? { chat: c, stap: 'vraag' } : null
              await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
            }}
          />
          {regel ? <Text dimColor hover={{ scope: groep }}>{' ⧉'}</Text> : null}
          {partner !== undefined ? <Text dimColor hover={{ scope: koppelGroep }}>{' ⇄'}</Text> : null}
        </Box>
        {regel ? (
          <Box display="none" hover={{ scope: groep, display: 'flex' }}>
            <Text dimColor hover={{ scope: groep }}>
              {regel}
            </Text>
          </Box>
        ) : null}
        {partner !== undefined ? (
          <Box display="none" hover={{ scope: koppelGroep, display: 'flex' }}>
            <Text dimColor hover={{ scope: koppelGroep }}>
              {tr(`Werkt samen met ${partner}`, `Works together with ${partner}`)}
            </Text>
          </Box>
        ) : null}
      </Box>
    )
  }
  const gekozen = lijst.filter(c => deelKeuze.has(c.id8))
  const uitleg = uitlegRegels(abo)
  // the merge or take-over is written to samengevoegd.json once the prompt is filled (the chat it went into is the open one)
  const klaar = async (text: string, kies: Deelchat[]) => {
    const gevuld = await $.prompt.fill({ text, mode: 'replace' }).then(() => true, () => false)
    if (gevuld && kies.length) await schrijfSamen($, { doel: await $.session.id().catch(() => ''), bronnen: kies.map(c => c.id8), titels: kies.map(c => c.titel || c.id8) })
    deelKeuze.clear()
    chatlijstStaat.deelNeem = null
    chatlijstStaat.deelKoppel = false
    // the new chat is in the list on the next draw
    chatlijstStaat.deelLijst = null
    await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
  }
  // a new empty chat first, so the request does not land in the open one; without one, the request is copied for pasting
  const neem = async (c: Deelchat) => {
    const tekst = neemTekst(c.id8, c.pad, c.titel) + (chatlijstStaat.deelKoppel ? "\n" + koppelRegel(c) : "")
    // the host takes { id } or { messages } (not {}): an empty list of rows is the new, empty conversation
    const nieuw = await $.session.load({ messages: [] }).then(r => !!r && !r.skip, () => false)
    if (!nieuw) {
      // the desktop app cannot clear its chat, but it opens a new one with the request filled in through its own link
      const geopend = await opent($, tekst)
      if (geopend) chatlijstStaat.deelLijst = null
      chatlijstStaat.deelNeem = null
      chatlijstStaat.deelKoppel = false
      if (!geopend) await $.ui.copy({ text: tekst }).catch(() => null)
      $.ui.toast(geopend ? tr('Nieuwe chat geopend: druk daar op Enter', 'New chat opened: press Enter there') : tr('Gekopieerd: open een nieuwe chat en plak', 'Copied: open a new chat and paste'))
      await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
      return
    }
    await klaar(tekst, [c])
  }
  // the merge into a chat of this account: the open one (doel null) takes the request here; another one is opened first, and when
  // that fails the request is copied for pasting in the open chat
  const samenIn = async (c: Deelchat, doel: Deelchat | null) => {
    const tekst = samenTekst([c]) + (chatlijstStaat.deelKoppel ? "\n" + koppelRegel(c) : "")
    if (doel) {
      const geopend = await $.session.load({ id: sessieNaam(doel.pad) }).then(r => !!r && !r.skip, () => false)
      if (!geopend) {
        chatlijstStaat.deelNeem = null
        chatlijstStaat.deelKoppel = false
        await $.ui.copy({ text: tekst }).catch(() => null)
        $.ui.toast(tr('Gekopieerd: open die chat en plak', 'Copied: open that chat and paste'))
        await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
        return
      }
    }
    await klaar(tekst, [c])
  }
  // a click on a chat (not the open one) asks at once where to continue it
  const nu = await $.session.id().catch(() => '')
  const openId8 = nu.slice(0, 8)
  const neemKeuze = gekozen.length === 1 && gekozen[0]!.id8 !== openId8 ? gekozen[0]! : null
  const vervolg = chatlijstStaat.deelNeem
  const eigen = overig.filter(c => c.id8 !== openId8 && c.id8 !== vervolg?.chat.id8)
  return (
    <Box flexDirection="column">
      {kop}
      {klap(
        'tweede',
        tr('Waarom een tweede abonnement', 'Why a second subscription'),
        '',
        <Box flexDirection="column">
          {uitleg.map((z, i) => (
            <Text key={`tweede-${i}`}>{z}</Text>
          ))}
        </Box>,
      )}
      <Text dimColor>{bronRegel()}</Text>
      <Box marginTop={1} flexDirection="column">
        <Text bold>{tr('Accounts', 'Accounts')}</Text>
        <Text>
          {aantal < 2
            ? tr('Op deze computer is één account.', 'This computer has one account.')
            : tr(`Op deze computer zijn ${aantal} accounts.`, `This computer has ${aantal} accounts.`)}
        </Text>
        {aantal < 2 ? (
          <Button
            key="deel-koppel"
            label={tr('Koppel tweede abo', 'Link a second subscription')}
            onPress={async () => {
              await $.prompt.fill({ text: '/login', mode: 'replace' }).catch(() => null)
            }}
          />
        ) : null}
        {eigenAcc.email ? <Text>{tr(`Dit account: ${eigenAcc.email}`, `This account: ${eigenAcc.email}`)}</Text> : null}
        {anderAccs.map(a =>
          accEmails[a] ? (
            <Text key={`ander-${a}`}>{tr(`Ander account: ${accEmails[a]}`, `Other account: ${accEmails[a]}`)}</Text>
          ) : (
            <Text key={`ander-${a}`} dimColor>{tr('nog onbekend: open daar één keer een chat', 'not known yet: open one chat there')}</Text>
          ),
        )}
        <Text dimColor>{tr('Wisselen: /login in de terminal, of af- en aanmelden via het menu van de desktop-app.', 'To switch: /login in the terminal, or sign out and back in from the desktop app menu.')}</Text>
      </Box>
      <Box marginTop={1} flexDirection="column">
        <Text bold>{tr('Chats op deze computer', 'Chats on this computer')}</Text>
        <Text dimColor>{dl.zoekt ? tr('De chats worden opgezocht. Dit kan even duren.', 'Looking up the chats. This can take a moment.') : tr('Klik op een chat om hem hier voort te zetten.', 'Click a chat to continue it here.')}</Text>
        {Input ? (
          <Box flexDirection="row" columnGap={1}>
            <Input
              key="deel-zoek"
              label={tr('Zoek:', 'Search:')}
              placeholder={tr('deel van de naam', 'part of the name')}
              submitLabel={tr('zoeken', 'search')}
              value={chatlijstStaat.deelZoek}
              onSubmit={async (value: string) => {
                chatlijstStaat.deelZoek = String(value ?? '').slice(0, 100)
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
            {zoek ? (
              <Button
                key="deel-zoek-weg"
                dimColor
                label={tr('wis', 'clear')}
                onPress={async () => {
                  chatlijstStaat.deelZoek = ''
                  await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
                }}
              />
            ) : null}
          </Box>
        ) : null}
        {zoek && !dl.zoekt && !anderen.length && !overig.length ? <Text dimColor>{tr('Geen chat met die naam.', 'No chat with that name.')}</Text> : null}
        {anderen.length ? <Text bold>{tr('Van je andere account', 'Of your other account')}</Text> : null}
        {kort(anderen).map(kiesKnop)}
        {anderen.length ? <Text bold>{tr('Van dit account en overige', 'Of this account and others')}</Text> : null}
        {kort(overig).map(kiesKnop)}
        {!zoek && (anderen.length > DEEL_KORT || overig.length > DEEL_KORT) ? (
          <Button
            key="deel-meer"
            dimColor
            label={chatlijstStaat.deelMeer ? tr('Toon minder', 'Show fewer') : tr(`Toon alle ${lijst.length}`, `Show all ${lijst.length}`)}
            onPress={async () => {
              chatlijstStaat.deelMeer = !chatlijstStaat.deelMeer
              await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
            }}
          />
        ) : null}
      </Box>
      <Box marginTop={1} flexDirection="column">
        {vervolg === null && gekozen.length === 1 && !neemKeuze ? <Text dimColor>{tr('Dit is de chat die open is.', 'This is the chat that is open.')}</Text> : null}
        {vervolg && vervolg.stap === 'vraag' ? (
          <Box flexDirection="column">
            <Text bold>{tr('Waar wil je verder?', 'Where do you want to continue?')}</Text>
            <Button
              key="deel-samenwerk"
              label={chatlijstStaat.deelKoppel ? tr('☑ Laat de chats daarna samenwerken', '☑ Let the chats work together from then on') : tr('☐ Laat de chats daarna samenwerken', '☐ Let the chats work together from then on')}
              onPress={async () => {
                chatlijstStaat.deelKoppel = !chatlijstStaat.deelKoppel
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
            <Button key="deel-nieuw" variant="primary" label={tr('In een nieuwe chat', 'In a new chat')} onPress={() => neem(vervolg.chat)} />
            <Button
              key="deel-samen"
              label={tr('Samenvoegen met een chat van dit account', 'Merge with a chat of this account')}
              onPress={async () => {
                chatlijstStaat.deelNeem = { chat: vervolg.chat, stap: 'samen' }
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
            <Button
              key="deel-terug"
              dimColor
              label={tr('Annuleer', 'Cancel')}
              onPress={async () => {
                chatlijstStaat.deelNeem = null
                chatlijstStaat.deelKoppel = false
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
          </Box>
        ) : null}
        {vervolg && vervolg.stap === 'samen' ? (
          <Box flexDirection="column">
            <Text bold>{tr('Samenvoegen met welke chat van dit account?', 'Merge with which chat of this account?')}</Text>
            <Button
              key="deel-samenwerk"
              label={chatlijstStaat.deelKoppel ? tr('☑ Laat de chats daarna samenwerken', '☑ Let the chats work together from then on') : tr('☐ Laat de chats daarna samenwerken', '☐ Let the chats work together from then on')}
              onPress={async () => {
                chatlijstStaat.deelKoppel = !chatlijstStaat.deelKoppel
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
            <Button key={`deel-doel-${openId8}`} variant="primary" label={tr('Deze chat (open)', 'This chat (open)')} onPress={() => samenIn(vervolg.chat, null)} />
            {kort(eigen).map(c => (
              <Button key={`deel-doel-${c.id8}`} label={c.titel || c.id8} onPress={() => samenIn(vervolg.chat, c)} />
            ))}
            <Button
              key="deel-terug"
              dimColor
              label={tr('Annuleer', 'Cancel')}
              onPress={async () => {
                chatlijstStaat.deelNeem = null
                chatlijstStaat.deelKoppel = false
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
          </Box>
        ) : null}
        {gekozen.length ? <Text dimColor>{tr('De knop zet het verzoek klaar; je verstuurt het zelf.', 'The button puts the request ready; you send it yourself.')}</Text> : null}
      </Box>
    </Box>
  )
}
