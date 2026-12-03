import { inject } from 'vue'

export type DriveType = 'fixed' | 'removable' | 'floppy' | 'optical' | 'network' | 'ram' | 'unknown'
export type DriveMedia = 'present' | 'none' | 'unknown'
export type DriveRole = 'data' | 'system' | 'policy-hidden'

export type DriveSnapshot = {
  root: string
  name: string
  label?: string
  display: string
  fsType?: string
  type: DriveType
  media: DriveMedia
  ready: boolean
  role: DriveRole
}

export type DriveStats = {
  root: string
  ready: boolean
  total: number
  free: number
  used: number
  error?: string
}

export type WidgetSdk = {
  fsDriveStats?: (roots: string[]) => Promise<DriveStats[]>
  navigate?: (root: string) => Promise<{ ok: true }>
  onHostChange?: (topic: 'drives', handler: () => void) => () => void
  lifecycle?: () => {
    keepInterval: (fn: () => void, ms: number) => () => void
    onResume: (fn: () => void) => () => void
  }
  settings?: () => { values: Readonly<Record<string, boolean>> }
}

let previewDrives: DriveSnapshot[] = []

export function setPreviewDrives(drives: DriveSnapshot[]): void {
  previewDrives = drives
}

export function getDrives(): DriveSnapshot[] {
  return previewDrives.map(drive => ({ ...drive }))
}

// NEW (2026-11-14): the widget imports GEM Shell's rename box (Rename a drive's label). A missing export made the
// whole preview fail to load (only the page's header showed). Here it only says what it would do.
export async function startRename(target: string | HTMLElement, _options?: unknown): Promise<void> {
  console.info('[preview] startRename:', typeof target === 'string' ? target : target.textContent?.trim())
}

// NEW (0.10.0, 2026-11-30): GEM Shell's context (useGemContext): main.ts provides it, as WidgetHost does
export type GemContext = {
  readonly size: 's' | 'm' | 'l'
  readonly shape: 'wide' | 'tall' | 'square'
  readonly place: 'grid' | 'sidebar' | 'toolbar' | 'embedded' | 'dialog' | 'window'
  readonly variant: Readonly<Record<string, string>>
  readonly box: { readonly width: number; readonly height: number }
}
export function useGemContext(): GemContext {
  return inject<GemContext>('gemContext')!
}
