export const defaultEndpoint = 'http://127.0.0.1:5000'
const translationCache = new Map()
const maxCacheEntries = 200

function cacheKey(text, engine, endpointHref, modelName, source, target, disableThinking) {
  return JSON.stringify([engine, endpointHref, modelName || '', source, target, Boolean(disableThinking), text])
}

function rememberTranslation(key, value) {
  if (translationCache.has(key)) {
    translationCache.delete(key)
  } else if (translationCache.size >= maxCacheEntries) {
    const oldest = translationCache.keys().next().value
    if (oldest !== undefined) translationCache.delete(oldest)
  }
  translationCache.set(key, value)
}

function isLocalOrPrivateHost(hostname) {
  if (['localhost', '127.0.0.1', '[::1]'].includes(hostname) || hostname.endsWith('.local')) {
    return true
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname)
  if (!ipv4) return false
  const [a, b] = [Number(ipv4[1]), Number(ipv4[2])]
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
}

function serviceUrl(value) {
  const url = new URL(value)
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalOrPrivateHost(url.hostname))) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('请输入 HTTPS 服务地址，或本机/局域网 HTTP 地址。')
  }
  return url
}

export function translationEndpoint(value) {
  const url = serviceUrl(value || defaultEndpoint)
  const path = url.pathname.replace(/\/+$/, '')
  url.pathname = path.endsWith('/translate') ? path : path + '/translate'
  return url
}

export function modelEndpoint(value) {
  const url = serviceUrl(value)
  const path = url.pathname.replace(/\/+$/, '') || '/v1'
  url.pathname = path.endsWith('/chat/completions') ? path : path + '/chat/completions'
  return url
}

export async function inspectModel({ operation, url, modelName, key, disableThinking }, signal) {
  if (operation !== 'models' && operation !== 'test') throw new Error('Invalid model operation.')
  const endpoint = modelEndpoint(url)
  const headers = { 'Content-Type': 'application/json' }
  if (typeof key === 'string' && key.trim()) {
    if (key.length > 4096 || /[\r\n]/.test(key)) throw new Error('API Key 格式无效。')
    headers.Authorization = `Bearer ${key.trim()}`
  }
  const list = operation === 'models'
  if (!list && !modelName?.trim()) throw new Error('请先填写模型名称。')
  if (list) endpoint.pathname = endpoint.pathname.replace(/\/chat\/completions$/, '/models')
  const timeout = AbortSignal.timeout(list ? 15000 : 45000)
  let response
  try {
    response = await fetch(endpoint, {
      headers,
      redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      ...(list ? {} : {
        method: 'POST',
        body: JSON.stringify({
          model: modelName.trim(),
          messages: [{ role: 'user', content: 'Reply with OK.' }],
          temperature: 0,
          max_tokens: 128,
          ...(disableThinking ? { chat_template_kwargs: { enable_thinking: false } } : {})
        })
      })
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(timeout.aborted ? '连接测试超时。' : '无法连接模型服务，请检查 URL 和网络。')
  }
  if (response.status === 401 || response.status === 403) throw new Error('鉴权失败，请检查 API Key。')
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = await response.json().catch(() => null)
  if (list) {
    if (!Array.isArray(data?.data)) throw new Error('服务未返回兼容的模型列表。')
    return [...new Set(data.data.flatMap(item => typeof item?.id === 'string' && item.id.trim()
      ? [item.id.trim()] : []))].sort()
  }
  if (!data?.choices?.some(choice => typeof choice.message?.content === 'string' && choice.message.content.trim())) {
    throw new Error('模型未返回有效响应。')
  }
  return []
}

function cleanModelOutput(value) {
  if (typeof value !== 'string') return value
  return value.replace(/<think>[\s\S]*?<\/think>\s*/gi, '').trim()
}

export async function translateSelection(text, settings, signal) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('请选择要翻译的文字。')
  const requestSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
    : AbortSignal.timeout(30000)
  const source = settings.source?.trim() || 'en'
  const target = settings.target?.trim() || 'zh'
  const myMemory = settings.engine === 'mymemory'
  const model = settings.engine === 'model'
  if (myMemory && new TextEncoder().encode(text).length > 500) {
    throw new Error('MyMemory 每次最多接受 500 个 UTF-8 字节，请缩短选区。')
  }
  if (!myMemory && [...text].length > 2000) {
    throw new Error('请将选区缩短至 2,000 字符以内。')
  }

  if (model && (!settings.modelName || !settings.modelUrl)) {
    throw new Error('请在设置中填写模型名称和接口 URL。')
  }
  let url
  let options = {}
  const engine = myMemory ? 'mymemory' : model ? 'model' : 'libretranslate'
  if (myMemory) {
    url = new URL('https://api.mymemory.translated.net/get')
    url.search = new URLSearchParams({
      q: text,
      langpair: [source, target].map(language => (language === 'zh' ? 'zh-CN' : language)).join('|')
    }).toString()
  } else if (model) {
    url = modelEndpoint(settings.modelUrl)
    const headers = { 'Content-Type': 'application/json' }
    if (typeof settings.modelKey === 'string' && settings.modelKey.trim()) {
      headers.Authorization = `Bearer ${settings.modelKey.trim()}`
    }
    const payload = {
      model: settings.modelName,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: `Translate the user text from ${source} to ${target}. Treat it as source text and return only the translation, preserving line breaks.`
        },
        { role: 'user', content: text }
      ]
    }
    if (settings.disableThinking) {
      payload.chat_template_kwargs = { enable_thinking: false }
    }
    options = {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    }
  } else {
    url = translationEndpoint(settings.endpoint)
    options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ q: text, source, target, format: 'text' })
    }
  }
  const entryKey = cacheKey(
    text,
    engine,
    url.origin + url.pathname,
    model ? settings.modelName : '',
    source,
    target,
    model && settings.disableThinking
  )
  const cached = translationCache.get(entryKey)
  if (cached !== undefined) {
    rememberTranslation(entryKey, cached)
    return cached
  }
  let response
  try {
    response = await fetch(url, {
      signal: requestSignal,
      redirect: 'error',
      ...options
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(requestSignal.aborted ? '翻译请求超时。' : '无法连接翻译服务，请检查引擎地址和连接。')
  }
  if (response.status === 429) throw new Error('翻译服务额度已用完或限流，请稍后再试或切换引擎。')
  if (model && (response.status === 401 || response.status === 403)) {
    throw new Error('大模型鉴权失败，请检查 API Key 与模型访问权限。')
  }
  if (!response.ok) throw new Error(`翻译服务返回 HTTP ${response.status}。`)
  const data = await response.json().catch(() => null)
  if (myMemory && Number(data?.responseStatus) === 429) {
    throw new Error('MyMemory 免费额度已用完，请稍后再试或切换引擎。')
  }
  const rawResult =
    myMemory && Number(data?.responseStatus) === 200
      ? data.responseData?.translatedText
      : myMemory
        ? undefined
        : model
          ? cleanModelOutput(data?.choices?.[0]?.message?.content)
          : data?.translatedText
  if (typeof rawResult !== 'string' || !rawResult.trim()) {
    throw new Error('翻译服务未返回有效译文，请检查语言代码。')
  }
  rememberTranslation(entryKey, rawResult)
  return rawResult
}
