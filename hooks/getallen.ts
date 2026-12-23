// How numbers, amounts and days are worded, and the person's own day.
import type { EngineInterface } from 'claude-code'
import { dollar } from './geld'
import { t as tr, taal } from './taal'

export const getal = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, taal() === 'en' ? ',' : '.')
export const bedrag = (usd: number) => (usd < -0.004 ? tr(`${dollar(-usd)} extra kosten`, `${dollar(-usd)} extra cost`) : tr(`${dollar(Math.max(usd, 0))} bespaard`, `${dollar(Math.max(usd, 0))} saved`))
export const tokens = (n: number) => (n < 0 ? tr(`${getal(-n)} tokens meer`, `${getal(-n)} more tokens`) : tr(`${getal(n)} tokens minder`, `${getal(n)} fewer tokens`))
export const datum = (s: string) => s.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$2-$1')
// the person's own day, not UTC: in the Netherlands the hour after midnight belonged to yesterday
export const dagVan = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export async function vandaag($: EngineInterface) {
  return dagVan(await $.clock.now())
}
