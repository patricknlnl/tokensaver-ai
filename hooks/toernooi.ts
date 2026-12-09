// The sentence itself comes signed from the server (verkoop/server/teksten.mjs, key `toernooi`), not from this file.

export const ZIN_ID = 'tokensaver-ai:toernooizin'

/** LeanMap/toernooizin: on unless the file holds 0. */
export const zinGekozen = (tekst: string) => tekst.trim() !== '0'

const NIVEAUS = new Set(['low', 'medium', 'high', 'xhigh', 'max'])
export const isNiveau = (x: unknown): x is string => typeof x === 'string' && NIVEAUS.has(x)

/** In LeanMap/denk-<chat> when the chat's last request went out without a level. */
export const GEEN_NIVEAU = 'geen'

/** Where the level came from: this chat's own last request ('stap'), CLAUDE_CODE_EFFORT_LEVEL ('env'), this chat's own last request
 * before the plugin or the chat was started again ('chat', kept in LeanMap/denk-<chat>), the last chat on this computer ('vorige'),
 * the settings ('settings'); '' when nothing says; 'uit' when the sentence is switched off. */
/** 'tekst': the sentence is on, but the server's text for it is not here (yet). */
export type ZinBron = '' | 'stap' | 'env' | 'chat' | 'vorige' | 'settings' | 'uit' | 'tekst'
export type Zin = { aan: boolean; denk: string; bron: ZinBron }

/** The level a system prompt is made for, from the first source that names one. A system prompt is made before the first request
 * of its turn, so a chat's own level is known from its second message on; before that, a variable that sets the level for the
 * session decides (also "auto" or "unset": then no level, so no sentence), then the level this chat itself last went out with
 * (after a restart; GEEN_NIVEAU when that request had none: then no sentence), then the level the last chat on this computer went
 * out with, then the settings. */
export const welkNiveau = async (bronnen: readonly (readonly [ZinBron, () => Promise<unknown>])[]): Promise<{ denk: string; bron: ZinBron }> => {
  for (const [bron, haal] of bronnen) {
    const x = await Promise.resolve()
      .then(haal)
      .catch(() => undefined)
    const v = typeof x === 'string' ? x.trim().toLowerCase() : ''
    if (v) return { denk: v, bron }
  }

  return { denk: '', bron: '' }
}

type Sectie = { id: string; text: string; scope: 'shared' | 'session' }
/** The sections with the sentence as the last one, on the session side of the cache boundary; never twice. */
export const metZin = (secties: readonly Sectie[], tekst: string): Sectie[] => [...secties.filter(s => s.id !== ZIN_ID), { id: ZIN_ID, text: tekst, scope: 'session' }]
/** Whether these sections already hold the sentence. */
export const heeftZin = (secties: readonly { id: string }[]) => secties.some(s => s.id === ZIN_ID)
