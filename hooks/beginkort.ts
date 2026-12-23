// Counts what is shorter at the start of a chat, and gives the instructions of a tool server when they are needed.
import type { EngineInterface } from 'claude-code'
import { logRegel } from './dagboek'
import { tel } from './kasboek'
import { promptRegel } from './logboek'

// What is shorter at the start counts once per chat or subagent (and again after a summary); text costs fewer tokens per letter there than output does.
export const gemeten = new Set<string>()
export async function eenmaal($: EngineInterface, wat: string, voor: number, na: number) {
  if (voor <= na || gemeten.has(wat)) return
  gemeten.add(wat)
  await tel($, voor * 0.73, na * 0.73, 'start', wat.split('|')[0] ?? '')
}

export const los = new Map<string, string>() // instructions per tool server
export const gegeven = new Set<string>()
export const voorvoegsel = (server: string) => `mcp__${server.replace(/[^\w-]/g, '_')}__`
// What of these this chat or subagent has not had yet.
export async function geef($: EngineInterface, loop: string, isVan: (voor: string) => boolean): Promise<string[]> {
  const uit: string[] = []
  for (const [server, t] of los)
    if (!gegeven.has(`${loop}|${server}`) && isVan(voorvoegsel(server))) {
      gegeven.add(`${loop}|${server}`)
      uit.push(`# MCP Server Instructions\n\n## ${server}\n${t}`)
      await tel($, 0, t.length, 'start', 'mcp-later')
      void logRegel($, promptRegel(loop, 'mcp-later', t.length))
    }

  return uit
}
