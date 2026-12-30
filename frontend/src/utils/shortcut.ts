/** 命令面板快捷键的显示文字：苹果设备用 ⌘K，其余用 Ctrl K */
export function commandShortcutLabel(platform = typeof navigator === 'undefined' ? '' : navigator.platform): string {
  return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘K' : 'Ctrl K'
}
