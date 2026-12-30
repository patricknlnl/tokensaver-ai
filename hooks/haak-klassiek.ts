// The classic hooks: the map and the reading rules of kaart-hook.mjs, and the title of a linked chat.
import type { On } from 'claude-code'
import { overnameNaam } from './overname'
import { meldVeilig } from './map'
import { kaartHook } from './node'
import { openHier } from './open'
import { totStop } from './rij'

export const haakKlassiek = (on: On): void => {
  // The classic SessionStart can come before session.start, and kaart-hook.mjs (a settings hook, beneath the modules in that chain) reads
  // LeanMap/open.json then: on the very first chat on a computer the file was not there yet and the map stayed shut for that chat's start.
  // Writing it here, before the hooks beneath run, puts it there in time. Nothing else changes: no file still means the technique stays shut.
  try {
    on('classic.SessionStart', async ($, e, next) => totStop(next.signal, async () => {
      await openHier($).catch(() => undefined)
      const ran = await next(e)
      const h = await kaartHook($, { ...e })
      return typeof h?.additionalContext === 'string' ? { ...ran, additionalContext: [...(ran.additionalContext ?? []), h.additionalContext] } : ran
    })).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'classic.SessionStart', next.error.kind, next.error.message ?? '')
      return next(e)
    })
    // a prompt that takes a chat over names the new chat after it, with a mark in front (the app keeps a name the person gave)
    on('classic.UserPromptSubmit', async ($, e, next) => totStop(next.signal, async () => {
      const ran = await next(e)
      const naam = overnameNaam(e.prompt ?? '')
      return naam ? { ...ran, sessionTitle: naam } : ran
    })).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'classic.UserPromptSubmit', next.error.kind, next.error.message ?? '')
      return next(e)
    })
    on('classic.SubagentStart', async ($, e, next) => totStop(next.signal, async () => {
      const ran = await next(e)
      const h = await kaartHook($, { ...e })
      return typeof h?.additionalContext === 'string' ? { ...ran, additionalContext: [...(ran.additionalContext ?? []), h.additionalContext] } : ran
    })).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'classic.SubagentStart', next.error.kind, next.error.message ?? '')
      return next(e)
    })
    // The map's Read and Skill rules: the classic PreToolUse, beneath every tool.call hook (so the order with the other Read hooks stays as it was).
    // Its envelope carries no agentId, while kaart-hook.mjs counts per agent (a subagent reads more before it is cut): tool.call, above it,
    // notes the agent of each call by its tool_use_id.
    const agentVan = new Map<string, string>()
    for (const tool of ['Read', 'Skill'] as const)
      on('tool.call', { tool }, async ($, e, next) => totStop(next.signal, async () => {
        if (e.agentId === undefined) return next(e)
        agentVan.set(e.tool_use_id, e.agentId)
        try {
          return await next(e)
        } finally {
          agentVan.delete(e.tool_use_id)
        }
      })).catch(async ($, e, next) => {
        meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
        return next(e)
      })
    for (const tool of ['Read', 'Skill'] as const)
      on('classic.PreToolUse', { tool }, async ($, e, next) => totStop(next.signal, async () => {
        const ran = await next(e)
        if (ran.deny !== undefined) return ran
        const env = e as unknown as { tool: string; tool_use_id: string; agentId?: string; agentType?: string; [argument: string]: unknown }
        const { tool: naam, tool_use_id: gebruik, agentId, agentType, ...args } = env
        const info = await $.session.info().catch(() => undefined)
        const h = await kaartHook($, {
          hook_event_name: 'PreToolUse',
          session_id: await $.session.id(),
          cwd: await $.session.cwd(),
          transcript_path: info?.transcriptPath ?? '',
          tool_name: naam,
          tool_use_id: gebruik,
          tool_input: args,
          ...((agentId ?? agentVan.get(gebruik)) !== undefined ? { agent_id: agentId ?? agentVan.get(gebruik), agent_type: agentType ?? '' } : {}),
        })
        if (!h) return ran
        if (h.permissionDecision === 'deny') return { deny: String(h.permissionDecisionReason ?? '') }
        return {
          ...ran,
          ...(h.updatedInput && typeof h.updatedInput === 'object' ? { updatedInput: h.updatedInput as Record<string, unknown> } : {}),
          ...(typeof h.additionalContext === 'string' ? { additionalContext: [...(ran.additionalContext ?? []), h.additionalContext] } : {}),
        }
      })).catch(async ($, e, next) => {
        meldVeilig($, 'fout', 'classic.PreToolUse', next.error.kind, next.error.message ?? '')
        return next(e)
      })
  } catch {
    // an engine without the classic events: kaart-hook.mjs keeps reading what session.start wrote
  }
}
