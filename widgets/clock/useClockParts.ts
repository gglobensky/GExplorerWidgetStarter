import { onMounted, ref, type Ref } from 'vue'
import type { PartProvider, WidgetSdk } from 'gexplorer/widgets'

/**
 * The key Clock saves for a provider's part: `type::point::id` (0.11.4: one provider can give several parts for one
 * point, each with its own id, GEM Shell 2026-11-28). Nothing was saved under the older `type::point` (no contribution
 * could show before), so nothing to carry over.
 */
export const partKey = (provider: Pick<PartProvider, 'type' | 'point' | 'id'>) => `${provider.type}::${provider.point}::${provider.id}`

/**
 * The providers of one of Clock's points (entry.ts consumes), read once when Clock mounts (GEM Shell 2026-11-15:
 * sdk.parts().list). A widget installed later shows after Clock reloads.
 */
export function useClockParts(sdk: WidgetSdk | undefined, point: string): Ref<readonly PartProvider[]> {
  const providers = ref<readonly PartProvider[]>([])
  onMounted(async () => {
    const parts = sdk?.parts?.()
    if (!parts) { console.warn(`[clock] ${point}: this GEM Shell has no sdk.parts(), so no providers are listed.`); return }
    try { providers.value = await parts.list(point) }
    catch (err) { console.error(`[clock] ${point}: listing its providers failed`, err) }
  })
  return providers
}
