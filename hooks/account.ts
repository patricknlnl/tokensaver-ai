// Which Claude account runs here, and the suffix that keeps the files of each account apart.
import type { EngineInterface } from 'claude-code'
import { huisVan, map } from './map'

// Per Claude account: the counters the panel adds up (savings, cash total, damage, look-back, per request, image reads) belong to the
// account that made them. The account comes from the app (CLAUDE_CODE_ACCOUNT_UUID) or else from the login record; only a short hash of
// it is kept. The files without a suffix are of the account named in LeanMap/eigenaar: the first account seen claims them, so a computer
// with one account keeps its history. Any other account gets its own files, `<name>-a<hash>.json`. No account (API key): no suffix.
const kortHash = (s: string) =>
  [0x811c9dc5, 0x01000193]
    .map(zaad => {
      let h = zaad
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0

      return h.toString(16).padStart(8, '0')
    })
    .join('')
// The short hash of this process's account (see above), or '' when there is no account.
export async function accountId($: EngineInterface): Promise<string> {
  let uuid: unknown = await $.env.get('CLAUDE_CODE_ACCOUNT_UUID')
  if (typeof uuid !== 'string' || !uuid) {
    try {
      const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) || (await huisVan($))
      uuid = (JSON.parse(await $.fs.read(`${cfg}/.claude.json`)) as { oauthAccount?: { accountUuid?: unknown } }).oauthAccount?.accountUuid
    } catch {
      uuid = ''
    }
  }

  return typeof uuid === 'string' && uuid ? kortHash(uuid) : ''
}
// The uuid and the email of the account that runs this Claude Code, from its config file (oauthAccount). Local only: nothing is sent.
export async function eigenAccount($: EngineInterface): Promise<{ uuid: string; email: string }> {
  try {
    const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) || (await huisVan($))
    const o = (JSON.parse(await $.fs.read(`${cfg}/.claude.json`)) as { oauthAccount?: { accountUuid?: unknown; emailAddress?: unknown } }).oauthAccount
    return { uuid: typeof o?.accountUuid === 'string' ? o.accountUuid : '', email: typeof o?.emailAddress === 'string' ? o.emailAddress : '' }
  } catch {
    return { uuid: '', email: '' }
  }
}
// LeanMap/accounts.json: account uuid -> email, merged at each session start. Local only.
async function accountsPad($: EngineInterface) {
  return `${await map($)}/LeanMap/accounts.json`
}
export async function leesAccounts($: EngineInterface): Promise<Record<string, string>> {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await accountsPad($)))
    return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, string>) : {}
  } catch {
    return {}
  }
}
export async function bewaarAccount($: EngineInterface) {
  const { uuid, email } = await eigenAccount($)
  if (!uuid || !email) return
  const oud = await leesAccounts($)
  if (oud[uuid] === email) return
  await $.fs.write(await accountsPad($), JSON.stringify({ ...oud, [uuid]: email })).catch(() => undefined)
}

// Shared with other files: read and set as accountStaat.<name>.
export const accountStaat = {
  eigenNu: undefined as string | undefined,
}

export async function eigen($: EngineInterface) {
  if (accountStaat.eigenNu !== undefined) return accountStaat.eigenNu
  const id = await accountId($)
  if (!id) return (accountStaat.eigenNu = '')
  const pad = `${await map($)}/LeanMap/eigenaar`
  let wie = ''
  try {
    wie = (await $.fs.read(pad)).trim()
  } catch (e) {
    if (/EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i.test(String(e))) return '' // busy: ask again next time, claim nothing
  }
  if (!/^[0-9a-f]{16}$/.test(wie)) {
    await $.fs.write(pad, id).catch(() => undefined)
    wie = id
  }
  // a second account leaves a mark, so the owner's chats too can say that the sum they show is of one account (isMeerAccounts)
  if (wie !== id && !(await $.fs.read(await meerPad($)).then(() => true, () => false))) await $.fs.write(await meerPad($), '1').catch(() => undefined)

  return (accountStaat.eigenNu = wie === id ? '' : `-a${id}`)
}
async function meerPad($: EngineInterface) {
  return `${await map($)}/LeanMap/meer-accounts`
}
/** More than one Claude account counts on this computer: each has its own sum, and the band says so. */
export async function isMeerAccounts($: EngineInterface) {
  return (await eigen($)) !== '' || (await $.fs.read(await meerPad($)).then(() => true, () => false))
}
