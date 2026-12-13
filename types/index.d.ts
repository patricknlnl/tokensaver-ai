export type Stand = { chatIn: number; chatUit: number; chatBeeld: number; totIn: number; totUit: number; totBeeld: number; chatUsd: number; totUsd: number; sinds: string; perAccount?: boolean }

/** The settings page: `tik` only makes it draw again after a file changed. */
export type Paneel = { tik: number; tab: 'overzicht' | 'instellingen' | 'verbruik'; bezig: boolean; advies: { hulpmodel: '' | 'opus' | 'sonnet'; hulpdenken: '' | 'medium' | 'low'; uitleg: string } | null; melding: string; uitleg?: string[]; meer?: boolean }

declare module 'claude-code' {
  interface PluginState {
    'tokensaver-ai': { uit: boolean; gezegd: boolean; stand: Stand; paneel: Paneel; node: boolean }
  }
}
