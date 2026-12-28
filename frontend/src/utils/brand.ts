export const BRAND_NAME = '小小科技'
const BRAND_SUBTITLE = 'AI 服务中转平台'

type Translate = (key: string) => string

function localized(value: string | null | undefined, preset: string, key: string, t: Translate): string {
  const text = value?.trim() || preset
  if (text !== preset) return text
  // 语言包还没加载时 t 会原样返回键名
  const translated = t(key)
  return translated && translated !== key ? translated : preset
}

/** 默认品牌名随界面语言切换；管理员自己填写的名称原样显示 */
export const localizeSiteName = (name: string | null | undefined, t: Translate) => localized(name, BRAND_NAME, 'brand.name', t)
export const localizeSiteSubtitle = (subtitle: string | null | undefined, t: Translate) => localized(subtitle, BRAND_SUBTITLE, 'brand.subtitle', t)
