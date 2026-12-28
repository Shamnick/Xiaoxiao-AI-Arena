import type { RequestSpec } from './types'

export type SnippetLanguage = 'curl' | 'python' | 'javascript'
export const SNIPPET_LANGUAGES: Array<{ id: SnippetLanguage; label: string }> = [
  { id: 'curl', label: 'curl' },
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JavaScript' }
]

export function authHeaders(auth: RequestSpec['auth'], key: string): Record<string, string> {
  if (auth === 'google') return { 'x-goog-api-key': key }
  if (auth === 'anthropic') return { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
  return { Authorization: `Bearer ${key}` }
}

/** 示例里不放整段图片数据，换成占位文字 */
function shorten(value: unknown): unknown {
  if (typeof value === 'string') {
    if (value.startsWith('data:')) return `${value.slice(0, value.indexOf(',') + 1)}<BASE64>`
    return value.length > 2000 ? '<BASE64>' : value
  }
  if (Array.isArray(value)) return value.map(shorten)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shorten(item)]))
  return value
}

const indent = (text: string, spaces: number) => text.replace(/\n/g, `\n${' '.repeat(spaces)}`)

function pythonLiteral(value: unknown): string {
  // 只替换字符串以外的 true、false、null
  return JSON.stringify(value, null, 4).replace(/"(?:[^"\\]|\\.)*"|\btrue\b|\bfalse\b|\bnull\b/g, (token) => ({ true: 'True', false: 'False', null: 'None' })[token] ?? token)
}

export function buildSnippet(language: SnippetLanguage, spec: RequestSpec, origin: string): string {
  const url = `${origin}${spec.path}`
  const json = spec.json && shorten(spec.json)
  const fields = (spec.form ?? []).filter(([, value]) => typeof value === 'string') as Array<[string, string]>
  const files = (spec.form ?? []).flatMap(([name, value]) => (typeof value === 'string' ? [] : [[name, value.name] as const]))

  if (language === 'curl') {
    const quote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`
    const lines = [`curl ${spec.method === 'GET' ? '' : `-X ${spec.method} `}"${url}"`]
    for (const [name, value] of Object.entries(authHeaders(spec.auth, '$API_KEY'))) lines.push(`-H "${name}: ${value}"`)
    if (json) lines.push('-H "Content-Type: application/json"', `-d ${quote(JSON.stringify(json, null, 2))}`)
    for (const [name, value] of fields) lines.push(`-F ${quote(`${name}=${value}`)}`)
    for (const [name, file] of files) lines.push(`-F ${quote(`${name}=@${file}`)}`)
    return lines.join(' \\\n  ')
  }

  const stream = Boolean(spec.json?.stream) || spec.path.includes('alt=sse')
  if (language === 'python') {
    const headers = Object.entries(authHeaders(spec.auth, '')).map(([name, value]) =>
      value.startsWith('Bearer') ? `"${name}": f"Bearer {API_KEY}"` : `"${name}": ${value ? `"${value}"` : 'API_KEY'}`)
    const args = [`"${url}"`, `headers={${headers.join(', ')}}`]
    if (json) args.push(`json=${indent(pythonLiteral(json), 4)}`)
    if (fields.length) args.push(`data=${indent(pythonLiteral(Object.fromEntries(fields)), 4)}`)
    if (files.length) args.push(`files=[${files.map(([name, file]) => `(${JSON.stringify(name)}, open(${JSON.stringify(file)}, "rb"))`).join(', ')}]`)
    if (stream) args.push('stream=True')
    const tail = stream ? 'for line in response.iter_lines(decode_unicode=True):\n    if line:\n        print(line)' : 'print(response.json())'
    return `import os\nimport requests\n\nAPI_KEY = os.environ["API_KEY"]\n\nresponse = requests.${spec.method.toLowerCase()}(\n    ${args.join(',\n    ')},\n)\nresponse.raise_for_status()\n${tail}`
  }

  const headers = Object.entries(authHeaders(spec.auth, '')).map(([name, value]) => {
    const key = /^[A-Za-z]+$/.test(name) ? name : `'${name}'`
    return value.startsWith('Bearer') ? `${key}: \`Bearer \${API_KEY}\`` : `${key}: ${value ? `'${value}'` : 'API_KEY'}`
  })
  if (json) headers.push(`'Content-Type': 'application/json'`)
  const options = [`headers: { ${headers.join(', ')} }`]
  if (spec.method !== 'GET') options.unshift(`method: '${spec.method}'`)
  if (json) options.push(`body: JSON.stringify(${indent(JSON.stringify(json, null, 2), 2)})`)
  let setup = 'const API_KEY = process.env.API_KEY\n'
  if (spec.form) {
    if (files.length) setup = `import { openAsBlob } from 'node:fs'\n\n${setup}`
    setup += `\nconst form = new FormData()\n`
    setup += fields.map(([name, value]) => `form.append(${JSON.stringify(name)}, ${JSON.stringify(value)})\n`).join('')
    setup += files.map(([name, file]) => `form.append(${JSON.stringify(name)}, await openAsBlob(${JSON.stringify(file)}), ${JSON.stringify(file)})\n`).join('')
    options.push('body: form')
  }
  const tail = stream
    ? 'const decoder = new TextDecoder()\nfor await (const chunk of response.body) {\n  process.stdout.write(decoder.decode(chunk, { stream: true }))\n}'
    : 'console.log(await response.json())'
  return `${setup}\nconst response = await fetch('${url}', {\n  ${options.join(',\n  ')}\n})\n${tail}`
}
