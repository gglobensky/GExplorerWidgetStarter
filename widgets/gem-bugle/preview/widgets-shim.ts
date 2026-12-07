import { onBeforeUnmount, reactive, watch, type Ref } from 'vue'

export type WidgetSdk = {
  networkFetch?: (url: string, options?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; statusText?: string; text(): Promise<string> }>
  configRead?: <T = any>(name: string) => Promise<T | null>
  configWrite?: (name: string, data: any) => Promise<void>
  openUrl?: (url: string, options?: { title?: string }) => Promise<{ ok: true }>
  setView?: (patch: Record<string, unknown>) => Promise<{ ok: true }>
  mediaImageCreate?: (source: { type: 'url'; url: string }, options?: Record<string, unknown>) => Promise<{ url: string }>
  lifecycle?: () => any
  settings?: () => any
  ui?: () => any
}

// 0.5.0: GEM Shell's context in the preview: the place and box from the address (?context=sidebar&width=…)
const params = new URLSearchParams(location.search)
const place = params.get('context') === 'sidebar' || params.get('context') === 'toolbar' ? params.get('context')! : 'grid'
const box = { width: Number(params.get('width')) || (place === 'toolbar' ? 430 : place === 'sidebar' ? 290 : 760), height: Number(params.get('height')) || (place === 'toolbar' ? 48 : place === 'sidebar' ? 330 : 560) }
const context = reactive({ size: 'm', shape: 'square', place, variant: {}, box, settled: box, textScale: 1, look: 0 })

export function useGemContext() {
  return context
}

export function observeSize(target: Ref<Element | null | undefined>, cb: (size: { width: number; height: number; border: { width: number; height: number } }, el: Element) => void): () => void {
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) {
      const el = entry.target as HTMLElement
      cb({ width: entry.contentRect.width, height: entry.contentRect.height, border: { width: el.offsetWidth, height: el.offsetHeight } }, el)
    }
  })
  const stop = watch(target, (el, old) => { if (old) observer.unobserve(old); if (el) observer.observe(el) }, { immediate: true })
  const off = () => { stop(); observer.disconnect() }
  onBeforeUnmount(off)
  return off
}
