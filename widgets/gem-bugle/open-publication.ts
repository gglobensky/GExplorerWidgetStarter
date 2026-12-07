import type { WidgetSdk } from 'gexplorer/widgets'

/** The story in the reader's browser (the reader's own choice, or where the Bugle can't show it: see ArticleReader). */
export async function openPublication(sdk: WidgetSdk | undefined, url: string, title?: string): Promise<void> {
  await sdk?.openUrl?.(url, { title })
}
