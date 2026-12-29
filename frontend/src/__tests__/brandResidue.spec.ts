import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  COMPLIANCE_DOC_URL_EN,
  COMPLIANCE_DOC_URL_ZH,
  LICENSE_NAME,
  REPO_SLUG,
  REPO_URL,
  UPSTREAM_NAME,
  UPSTREAM_URL
} from '@/constants/brand'
import en from '@/i18n/locales/en'
import zh from '@/i18n/locales/zh'

const here = dirname(fileURLToPath(import.meta.url))
const srcRoot = resolve(here, '..')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      return name === '__tests__' || name === 'node_modules' ? [] : walk(full)
    }
    return /\.(ts|vue)$/.test(name) && !/\.(spec|test)\.ts$/.test(name) ? [full] : []
  })
}

const files = walk(srcRoot).map((full) => ({
  path: relative(srcRoot, full).replace(/\\/g, '/'),
  text: readFileSync(full, 'utf8')
}))

/** 只有品牌常量文件可以保留上游仓库地址，供来源说明和“关于”页引用 */
const BRAND_DECLARATION = 'constants/brand.ts'

function flattenLocale(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (value === null || typeof value !== 'object') return []
  return Object.values(value as Record<string, unknown>).flatMap(flattenLocale)
}

function localeLeafKeys(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : []
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    localeLeafKeys(child, prefix ? `${prefix}.${key}` : key)
  )
}

describe('brand residue', () => {
  it('keeps brand constants and attribution links inside the project', () => {
    expect(REPO_SLUG).toBe('Shamnick/Xiaoxiao-AI-Arena')
    expect(REPO_URL).toBe(`https://github.com/${REPO_SLUG}`)
    expect(LICENSE_NAME).toBe('LGPL-3.0')
    expect(UPSTREAM_NAME).toBe('Sub2API')
    expect(UPSTREAM_URL).toBe('https://github.com/Wei-Shaw/sub2api')
    expect(COMPLIANCE_DOC_URL_ZH.startsWith(`${REPO_URL}/`)).toBe(true)
    expect(COMPLIANCE_DOC_URL_EN.startsWith(`${REPO_URL}/`)).toBe(true)
  })

  it('removes upstream marketing, collector and registry links from the interface', () => {
    const forbidden = [
      /sub2api\.io/i,
      /tls\.sub2api\.org/i,
      /github\.com\/Wei-Shaw\/sub2api/i,
      /ghcr\.io\/[^\s'"`]*sub2api/i
    ]
    for (const file of files) {
      if (file.path === BRAND_DECLARATION) continue
      for (const pattern of forbidden) {
        expect(pattern.test(file.text), `${file.path} 仍包含上游链接 ${pattern}`).toBe(false)
      }
    }
    expect(existsSync(resolve(srcRoot, 'components/common/ProxyAdBanner.vue'))).toBe(false)
    for (const file of files) {
      expect(file.text.includes('ProxyAdBanner'), `${file.path} 仍引用 ProxyAdBanner`).toBe(false)
    }
  })

  it('sends attribution links to the internal about page instead of the upstream repository', () => {
    for (const path of ['components/brand/BrandHome.vue', 'components/layout/AppHeader.vue', 'views/KeyUsageView.vue']) {
      const file = files.find((item) => item.path === path)
      expect(file, `${path} 不存在`).toBeDefined()
      expect(file!.text).toContain('to="/about"')
      expect(file!.text).not.toContain('UPSTREAM_URL')
      expect(file!.text).not.toContain('UPSTREAM_NAME')
    }
  })

  it('keeps the about page with source attribution and full license text', () => {
    const router = files.find((item) => item.path === 'router/index.ts')!.text
    expect(router).toContain("path: '/about'")
    expect(router).toContain("import('@/views/AboutView.vue')")
    const about = files.find((item) => item.path === 'views/AboutView.vue')!.text
    expect(about).toContain("LICENSE?raw")
    expect(about).toContain('UPSTREAM_NAME')
    expect(about).toContain('UPSTREAM_URL')
    expect(about).toContain('LICENSE_NAME')
    expect(about).toContain('REPO_URL')
    expect(about).toContain('COMPLIANCE_DOC_URL_ZH')
  })

  it('keeps locale copy free of the upstream brand name', () => {
    const allowedEnvVar = 'SUB2API_CLAUDE_CLI_VERSION'
    for (const value of [...flattenLocale(zh), ...flattenLocale(en)]) {
      const cleaned = value.split(allowedEnvVar).join('')
      expect(cleaned, `文案仍包含上游名称：${value}`).not.toMatch(/sub2api|wei-shaw/i)
    }
    expect(Object.keys(zh.about)).toEqual(Object.keys(en.about))
    expect(Object.keys(zh.about.origin)).toEqual(Object.keys(en.about.origin))
    expect(Object.keys(zh.about.license)).toEqual(Object.keys(en.about.license))
    expect(localeLeafKeys(zh.about).sort()).toEqual(localeLeafKeys(en.about).sort())
  })

  it('uses project brand prefixes for exported files', () => {
    const accounts = files.find((item) => item.path === 'views/admin/AccountsView.vue')!.text
    const proxies = files.find((item) => item.path === 'views/admin/ProxiesView.vue')!.text
    expect(accounts).toContain('xiaoxiao-account-')
    expect(proxies).toContain('xiaoxiao-proxy-')
    expect(accounts).not.toMatch(/sub2api-account/i)
    expect(proxies).not.toMatch(/sub2api-proxy/i)
  })
})
