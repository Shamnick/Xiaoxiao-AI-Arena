import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import { localizeSiteName } from '@/utils/brand'
import type { PosterBrand } from '@/utils/poster'
import { sanitizeUrl } from '@/utils/url'

/** 海报上的站点名称和图标，与页面顶部保持一致 */
export function usePosterBrand() {
  const { t } = useI18n()
  const appStore = useAppStore()
  return computed<PosterBrand>(() => ({
    name: localizeSiteName(appStore.cachedPublicSettings?.site_name || appStore.siteName, t),
    logo: sanitizeUrl(appStore.cachedPublicSettings?.site_logo || appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }) || '/logo.svg'
  }))
}
