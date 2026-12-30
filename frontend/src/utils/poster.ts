/** 分享海报：作品卡、邀请海报和月度报告共用的画布工具，配色跟随当前主题色调 */
import QRCode from 'qrcode'

export const POSTER_WIDTH = 1080
export const POSTER_PADDING = 72
const FONT = '-apple-system, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif'

export type Ctx = CanvasRenderingContext2D
export interface PosterBrand {
  name: string
  logo: string
}

/** 读取 style.css 里的主题变量，例如 tone('primary-400', 0.5) */
export function tone(name: string, alpha = 1): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim() || '34 211 238'
  return `rgba(${value.split(/\s+/).join(', ')}, ${alpha})`
}

export const font = (size: number, weight = 400) => `${weight} ${size}px ${FONT}`

export function createPoster(height: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas')
  canvas.width = POSTER_WIDTH
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.textBaseline = 'alphabetic'
  return { canvas, ctx }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    // 跨域图片不带这个标记会让画布无法导出
    if (/^https?:/i.test(src)) image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('image load failed'))
    image.src = src
  })
}

/** 深空底、两团星云光和一束编成结的细光丝 */
export function drawBackdrop(ctx: Ctx, knot: { x: number; y: number; scale: number }) {
  const { width, height } = ctx.canvas
  ctx.fillStyle = '#020617'
  ctx.fillRect(0, 0, width, height)
  const glow = (x: number, y: number, radius: number, color: string, clear: string) => {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, clear)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  }
  glow(width * 0.1, 0, width * 0.95, tone('nebula-a', 0.6), tone('nebula-a', 0))
  glow(width, height * 0.85, width * 0.95, tone('nebula-b', 0.55), tone('nebula-b', 0))

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineWidth = 1.4
  const STRANDS = 26
  for (let strand = 0; strand < STRANDS; strand++) {
    const offset = (strand / (STRANDS - 1) - 0.5) * 0.62
    const gradient = ctx.createLinearGradient(knot.x - knot.scale * 3, 0, knot.x + knot.scale * 3, 0)
    gradient.addColorStop(0, tone('primary-400', 0.34))
    gradient.addColorStop(0.55, tone('glow-mid', 0.2))
    gradient.addColorStop(1, tone('glow-end', 0.32))
    ctx.strokeStyle = gradient
    ctx.beginPath()
    for (let step = 0; step <= 360; step++) {
      const a = (step / 360) * Math.PI * 2
      const spread = 1 + offset * Math.sin(3 * a + strand * 0.05) * 0.34
      const x = knot.x + (Math.sin(a) + 2 * Math.sin(2 * a)) * knot.scale * spread
      const y = knot.y - (Math.cos(a) - 2 * Math.cos(2 * a)) * knot.scale * spread
      if (step) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.stroke()
  }
  ctx.restore()
}

/** 按宽度换行：中文逐字断，英文尽量按词断；超出行数时以省略号结尾 */
export function wrapText(measure: (text: string) => number, text: string, maxWidth: number, maxLines: number): string[] {
  const tokens = text.replace(/\s+/g, ' ').trim().match(/[A-Za-z0-9_.,:;!?'"()/@#%&+=-]+|\s|[^\s]/gu) ?? []
  const lines: string[] = []
  let line = ''
  const push = () => { lines.push(line.trimEnd()); line = '' }
  for (const token of tokens) {
    // 句读标点不放到行首，宁可略微超出右边
    if (measure(line + token) <= maxWidth || (line && /^[，。、！？；：）》」』”’…]$/u.test(token))) {
      line += token
      continue
    }
    if (line.trim()) push()
    if (token === ' ') continue
    // 单个词比整行还长时逐字拆开
    for (const char of token) {
      if (line && measure(line + char) > maxWidth) push()
      line += char
    }
  }
  if (line.trim()) push()
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last && measure(`${last}…`) > maxWidth) last = [...last].slice(0, -1).join('')
  kept[maxLines - 1] = `${last.trimEnd()}…`
  return kept
}

export function drawLines(ctx: Ctx, lines: string[], x: number, y: number, lineHeight: number): number {
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight))
  return y + lines.length * lineHeight
}

/** 主色到点缀色的横向渐变，用于大字和分隔线 */
export function neonGradient(ctx: Ctx, from: number, to: number): CanvasGradient {
  const gradient = ctx.createLinearGradient(from, 0, to, 0)
  gradient.addColorStop(0, tone('primary-400'))
  gradient.addColorStop(0.55, tone('glow-mid'))
  gradient.addColorStop(1, tone('glow-end'))
  return gradient
}

export function panel(ctx: Ctx, x: number, y: number, width: number, height: number, radius = 28) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = tone('primary-400', 0.28)
  ctx.stroke()
}

/** 站点图标加名称；自定义图标读不到时换成内置图标 */
export async function drawBrand(ctx: Ctx, brand: PosterBrand, x: number, y: number, size = 60) {
  const logo = await loadImage(brand.logo).catch(() => loadImage('/logo.svg')).catch(() => null)
  if (logo) {
    const ratio = Math.min(size / (logo.width || size), size / (logo.height || size))
    const width = (logo.width || size) * ratio
    const height = (logo.height || size) * ratio
    ctx.drawImage(logo, x + (size - width) / 2, y + (size - height) / 2, width, height)
  }
  ctx.fillStyle = '#f4feff'
  ctx.font = font(size * 0.56, 700)
  ctx.fillText(brand.name, x + (logo ? size + 18 : 0), y + size * 0.7)
}

/** 白底二维码；深色底上直接画反色码，很多扫码器认不出来 */
export async function drawQr(ctx: Ctx, url: string, x: number, y: number, size: number) {
  const code = document.createElement('canvas')
  // 海报底色深，四周要留够白边才好扫
  await QRCode.toCanvas(code, url, { width: size * 2, margin: 3, errorCorrectionLevel: 'M', color: { dark: '#020617', light: '#ffffff' } })
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(code, x, y, size, size)
  ctx.restore()
}

export function posterBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('export failed'))), 'image/png')
  })
}

export interface WorkPosterInput {
  image: string
  prompt: string
  model: string
  brand: PosterBrand
  labels: { prompt: string; model: string; scan: string }
  url: string
}

/** 作品卡：图片占满宽度，下方是提示词、模型和二维码 */
export async function drawWorkPoster(input: WorkPosterInput): Promise<HTMLCanvasElement> {
  const image = await loadImage(input.image)
  const width = POSTER_WIDTH - POSTER_PADDING * 2
  // 特别长或特别扁的图居中裁切，避免海报比例失衡
  const imageHeight = Math.round(width * Math.min(1.4, Math.max(0.5, image.height / image.width)))
  const probe = createPoster(1).ctx
  probe.font = font(36)
  const prompt = wrapText((text) => probe.measureText(text).width, input.prompt, width, 4)
  const imageTop = 176
  const promptTop = imageTop + imageHeight + 76
  const footerTop = promptTop + (prompt.length ? 34 + prompt.length * 54 + 20 : 0)
  const { canvas, ctx } = createPoster(footerTop + 296)

  drawBackdrop(ctx, { x: POSTER_WIDTH * 0.86, y: 120, scale: 90 })
  await drawBrand(ctx, input.brand, POSTER_PADDING, 64)

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(POSTER_PADDING, imageTop, width, imageHeight, 32)
  ctx.save()
  ctx.shadowColor = tone('primary-400', 0.45)
  ctx.shadowBlur = 60
  ctx.fillStyle = '#020617'
  ctx.fill()
  ctx.restore()
  ctx.clip()
  const scale = Math.max(width / image.width, imageHeight / image.height)
  ctx.drawImage(image, POSTER_PADDING + (width - image.width * scale) / 2, imageTop + (imageHeight - image.height * scale) / 2, image.width * scale, image.height * scale)
  ctx.restore()

  if (prompt.length) {
    ctx.font = font(24, 600)
    ctx.fillStyle = tone('primary-300')
    ctx.fillText(input.labels.prompt, POSTER_PADDING, promptTop)
    ctx.font = font(36)
    ctx.fillStyle = '#e6edf9'
    drawLines(ctx, prompt, POSTER_PADDING, promptTop + 56, 54)
  }

  const qr = 200
  const qrX = POSTER_WIDTH - POSTER_PADDING - qr
  ctx.fillStyle = neonGradient(ctx, POSTER_PADDING, qrX - 40)
  ctx.fillRect(POSTER_PADDING, footerTop + 26, qrX - POSTER_PADDING - 40, 3)
  ctx.font = font(24)
  ctx.fillStyle = '#a9b9d6'
  ctx.fillText(input.labels.model, POSTER_PADDING, footerTop + 86)
  ctx.font = font(34, 700)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(wrapText((text) => ctx.measureText(text).width, input.model, qrX - POSTER_PADDING - 40, 1)[0] ?? '', POSTER_PADDING, footerTop + 130)
  ctx.font = font(24)
  ctx.fillStyle = '#a9b9d6'
  ctx.fillText(input.labels.scan, POSTER_PADDING, footerTop + 176)
  await drawQr(ctx, input.url, qrX, footerTop + 26, qr)
  return canvas
}

export interface InvitePosterInput {
  brand: PosterBrand
  title: string
  subtitle: string
  points: string[]
  codeLabel: string
  code: string
  scan: string
  url: string
}

export async function drawInvitePoster(input: InvitePosterInput): Promise<HTMLCanvasElement> {
  const { canvas, ctx } = createPoster(1620)
  const width = POSTER_WIDTH - POSTER_PADDING * 2
  drawBackdrop(ctx, { x: POSTER_WIDTH * 0.72, y: 400, scale: 170 })
  await drawBrand(ctx, input.brand, POSTER_PADDING, 72, 68)

  ctx.font = font(88, 800)
  const title = wrapText((text) => ctx.measureText(text).width, input.title, width, 3)
  ctx.fillStyle = neonGradient(ctx, POSTER_PADDING, POSTER_PADDING + 760)
  let y = drawLines(ctx, title, POSTER_PADDING, 330, 112)
  ctx.font = font(36)
  ctx.fillStyle = '#cfdaec'
  y = drawLines(ctx, wrapText((text) => ctx.measureText(text).width, input.subtitle, width, 3), POSTER_PADDING, y - 10, 56)

  y += 36
  for (const point of input.points) {
    ctx.fillStyle = tone('primary-400')
    ctx.beginPath()
    ctx.arc(POSTER_PADDING + 9, y - 11, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = font(34, 500)
    ctx.fillStyle = '#ffffff'
    y = drawLines(ctx, wrapText((text) => ctx.measureText(text).width, point, width - 44, 2), POSTER_PADDING + 44, y, 50) + 20
  }

  const box = 420
  const top = canvas.height - POSTER_PADDING - box
  panel(ctx, POSTER_PADDING, top, width, box, 36)
  await drawQr(ctx, input.url, POSTER_PADDING + 46, top + 46, box - 92)
  const textX = POSTER_PADDING + box
  const textWidth = width - box - 40
  ctx.font = font(28)
  ctx.fillStyle = '#a9b9d6'
  ctx.fillText(input.codeLabel, textX, top + 130)
  let size = 64
  do ctx.font = font(size, 800); while (ctx.measureText(input.code).width > textWidth && (size -= 4) > 24)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(input.code, textX, top + 210)
  ctx.font = font(28)
  ctx.fillStyle = '#cfdaec'
  drawLines(ctx, wrapText((text) => ctx.measureText(text).width, input.scan, textWidth, 3), textX, top + 290, 42)
  return canvas
}

export interface ReportPosterInput {
  brand: PosterBrand
  title: string
  period: string
  /** 头条数字，例如总 Token */
  hero: { label: string; value: string }
  stats: Array<{ label: string; value: string }>
  calendar: { label: string; weeks: Array<Array<{ level: number } | null>>; weekdays: string[] }
  models: { label: string; items: Array<{ name: string; share: number }>; empty: string }
  scan: string
  url: string
}

/** 与页面热力图相同的五级深浅 */
const HEAT_FILLS = () => ['rgba(148, 163, 184, 0.14)', tone('primary-800'), tone('primary-600'), tone('primary-400'), tone('primary-200')]

export async function drawReportPoster(input: ReportPosterInput): Promise<HTMLCanvasElement> {
  const width = POSTER_WIDTH - POSTER_PADDING * 2
  const cell = 58
  const gap = 10
  const rows = Math.max(1, input.models.items.length)
  const calendarTop = 760
  const calendarHeight = 96 + input.calendar.weeks.length * (cell + gap) + 60
  const modelsTop = calendarTop + calendarHeight + 32
  const modelsHeight = 96 + rows * 66 + 20
  const { canvas, ctx } = createPoster(modelsTop + modelsHeight + 296)
  const fit = (text: string, max: number) => wrapText((value) => ctx.measureText(value).width, text, max, 1)[0] ?? ''

  drawBackdrop(ctx, { x: POSTER_WIDTH * 0.8, y: 330, scale: 130 })
  await drawBrand(ctx, input.brand, POSTER_PADDING, 64)
  ctx.font = font(30, 500)
  ctx.fillStyle = '#a9b9d6'
  ctx.fillText(input.period, POSTER_PADDING, 218)
  ctx.font = font(68, 800)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(input.title, POSTER_PADDING, 296)

  ctx.font = font(28)
  ctx.fillStyle = '#a9b9d6'
  ctx.fillText(input.hero.label, POSTER_PADDING, 400)
  ctx.font = font(136, 800)
  ctx.fillStyle = neonGradient(ctx, POSTER_PADDING, POSTER_PADDING + 640)
  ctx.fillText(input.hero.value, POSTER_PADDING - 4, 528)

  const column = (width - 24 * (input.stats.length - 1)) / input.stats.length
  input.stats.forEach(({ label, value }, index) => {
    const x = POSTER_PADDING + index * (column + 24)
    panel(ctx, x, 584, column, 144)
    ctx.font = font(24)
    ctx.fillStyle = '#a9b9d6'
    ctx.fillText(fit(label, column - 48), x + 26, 634)
    ctx.font = font(42, 700)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(fit(value, column - 48), x + 26, 694)
  })

  // 一行一周，和手机日历一致
  panel(ctx, POSTER_PADDING, calendarTop, width, calendarHeight)
  ctx.font = font(28, 600)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(input.calendar.label, POSTER_PADDING + 32, calendarTop + 58)
  const step = (width - 64) / 7
  ctx.font = font(22)
  ctx.fillStyle = '#a9b9d6'
  ctx.textAlign = 'center'
  input.calendar.weekdays.forEach((day, index) => ctx.fillText(day, POSTER_PADDING + 32 + step * (index + 0.5), calendarTop + 106))
  ctx.textAlign = 'left'
  const fills = HEAT_FILLS()
  input.calendar.weeks.forEach((week, row) => week.forEach((day, index) => {
    if (!day) return
    ctx.beginPath()
    ctx.roundRect(POSTER_PADDING + 32 + step * index + 5, calendarTop + 126 + row * (cell + gap), step - 10, cell, 12)
    ctx.fillStyle = fills[day.level]
    ctx.fill()
  }))

  panel(ctx, POSTER_PADDING, modelsTop, width, modelsHeight)
  ctx.font = font(28, 600)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(input.models.label, POSTER_PADDING + 32, modelsTop + 58)
  if (!input.models.items.length) {
    ctx.font = font(26)
    ctx.fillStyle = '#a9b9d6'
    ctx.fillText(input.models.empty, POSTER_PADDING + 32, modelsTop + 126)
  }
  input.models.items.forEach(({ name, share }, index) => {
    const y = modelsTop + 118 + index * 66
    const barX = POSTER_PADDING + 32
    const barWidth = width - 64
    const percent = `${Math.round(share * 100)}%`
    ctx.font = font(27)
    ctx.fillStyle = '#e6edf9'
    ctx.fillText(fit(name, barWidth - 120), barX, y)
    ctx.textAlign = 'right'
    ctx.fillText(percent, barX + barWidth, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)'
    ctx.beginPath()
    ctx.roundRect(barX, y + 14, barWidth, 10, 5)
    ctx.fill()
    ctx.fillStyle = tone('primary-400')
    ctx.beginPath()
    ctx.roundRect(barX, y + 14, Math.max(10, barWidth * Math.min(1, share)), 10, 5)
    ctx.fill()
  })

  const footerTop = canvas.height - 260
  const qr = 196
  ctx.fillStyle = neonGradient(ctx, POSTER_PADDING, POSTER_WIDTH - POSTER_PADDING - qr - 40)
  ctx.fillRect(POSTER_PADDING, footerTop + 20, width - qr - 40, 3)
  ctx.font = font(28)
  ctx.fillStyle = '#cfdaec'
  drawLines(ctx, wrapText((text) => ctx.measureText(text).width, input.scan, width - qr - 60, 2), POSTER_PADDING, footerTop + 86, 42)
  await drawQr(ctx, input.url, POSTER_WIDTH - POSTER_PADDING - qr, footerTop + 14, qr)
  return canvas
}
