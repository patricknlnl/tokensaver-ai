// Where the sales server lives. hooks/tegoed.mjs carries the same address (it runs in plain Node, which may not read .ts);
// verkoop/server/proef.mjs checks that the two agree. Change both when the address changes.
export const SERVER = 'https://api.tokensaver.ai'
export const KOOP = `${SERVER}/buy`
/** The newest version, a small file the website keeps ({"versie": "0.50.0"}); read at most once a day, nothing sent along. */
export const VERSIE = 'https://tokensaver.ai/versie.json'
