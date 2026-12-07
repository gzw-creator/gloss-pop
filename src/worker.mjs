import { defaultEndpoint, inspectModel, modelEndpoint, translateSelection, translationEndpoint } from './translation.mjs'

const credentialId = 'model-api-key'
const enginesStorageKey = 'engines-v1'
const statusBarId = 'gloss-pop-status'

async function readKeyStore(orca) {
  try {
    const raw = await orca.secrets.get(credentialId)
    if (!raw) return { version: 2, keys: {} }
    const parsed = JSON.parse(raw)
    if (parsed?.version === 2 && parsed.keys && typeof parsed.keys === 'object') {
      return parsed
    }
    if (typeof parsed?.endpoint === 'string' && typeof parsed?.key === 'string') {
      return { version: 2, keys: { [parsed.endpoint]: { endpoint: parsed.endpoint, key: parsed.key } } }
    }
  } catch {}
  return { version: 2, keys: {} }
}

async function writeKeyStore(orca, store) {
  await orca.secrets.set(credentialId, JSON.stringify(store))
}

async function readModelKey(orca, url, engineId) {
  if (!url) return undefined
  const endpoint = modelEndpoint(url).href
  const store = await readKeyStore(orca)
  if (engineId && store.keys[engineId]?.endpoint === endpoint) {
    return store.keys[engineId].key
  }
  if (store.keys[endpoint]?.endpoint === endpoint) {
    return store.keys[endpoint].key
  }
  for (const entry of Object.values(store.keys)) {
    if (entry?.endpoint === endpoint && typeof entry.key === 'string') return entry.key
  }
  return undefined
}

async function readEngineState(orca) {
  const settings = await orca.settings.get()
  const stored = (await orca.storage.get(enginesStorageKey).catch(() => null)) || {}
  const customEngines = Array.isArray(stored.customEngines) ? [...stored.customEngines] : []
  let activeEngine =
    typeof stored.activeEngine === 'string' && stored.activeEngine
      ? stored.activeEngine
      : settings.engine || 'libretranslate'
  if (
    activeEngine !== 'libretranslate' &&
    activeEngine !== 'mymemory' &&
    !customEngines.some(item => item.id === activeEngine)
  ) {
    activeEngine = settings.engine || 'libretranslate'
  }
  return { settings, activeEngine, customEngines }
}

function resolveEngineLabel(activeEngine, customEngines) {
  if (activeEngine === 'libretranslate') return 'LibreTranslate'
  if (activeEngine === 'mymemory') return 'MyMemory'
  const found = customEngines.find(item => item.id === activeEngine)
  return found ? found.name : 'LibreTranslate'
}

async function updateStatusBar(orca) {
  try {
    const { settings, activeEngine, customEngines } = await readEngineState(orca)
    const label = resolveEngineLabel(activeEngine, customEngines)
    const shortcut = settings.shortcut || 'Ctrl+Alt+F'
    await orca.host.call('statusBar.update', {
      id: statusBarId,
      text: `Gloss Pop · ${label}`,
      tooltip: settings.uiLanguage === 'en'
        ? `Gloss Pop · ${label} · Open the panel to manage engines · ${shortcut}`
        : `Gloss Pop · 当前引擎：${label}（点击打开侧栏切换或新增引擎，快捷键 ${shortcut}）`,
      visible: true
    })
  } catch {}
}

export default function activate(orca) {
  orca.panels.handle('inspectModel', async (input, { signal }) => {
    try {
      const url = modelEndpoint(input.url).href
      const key = input.key?.trim() || await readModelKey(orca, url, input.engineId)
      return { models: await inspectModel({ ...input, url, key }, signal) }
    } catch (error) {
      return { error: error.message }
    }
  })
  void updateStatusBar(orca)
  orca.settings.onDidChange(() => void updateStatusBar(orca))
  orca.storage.onDidChange(() => void updateStatusBar(orca))

  orca.panels.handle('getState', async () => {
    const { settings, activeEngine, customEngines } = await readEngineState(orca)
    const store = await readKeyStore(orca)
    const keyStatus = {}
    for (const item of customEngines) {
      if (item.type === 'openai' && item.url) {
        try {
          const endpoint = modelEndpoint(item.url).href
          keyStatus[item.id] = Boolean(
            store.keys[item.id]?.endpoint === endpoint || store.keys[endpoint]?.endpoint === endpoint
          )
        } catch {
          keyStatus[item.id] = false
        }
      }
    }
    return {
      activeEngine,
      customEngines,
      keyStatus,
      settings: {
        uiLanguage: settings.uiLanguage || 'zh',
        endpoint: settings.endpoint || defaultEndpoint,
        source: settings.source || 'en',
        target: settings.target || 'zh',
        shortcut: settings.shortcut || 'Ctrl+Alt+F',
        autoTranslateOnSelect: Boolean(settings.autoTranslateOnSelect)
      }
    }
  })

  orca.panels.handle('setActiveEngine', async ({ engineId }) => {
    const { customEngines } = await readEngineState(orca)
    const valid =
      engineId === 'libretranslate' ||
      engineId === 'mymemory' ||
      customEngines.some(item => item.id === engineId)
    if (!valid) return { error: '未找到指定翻译引擎。' }
    await orca.storage.set(enginesStorageKey, { activeEngine: engineId, customEngines })
    if (engineId === 'libretranslate' || engineId === 'mymemory') {
      await orca.settings.set('engine', engineId)
    }
    await updateStatusBar(orca)
    return { ok: true }
  })

  orca.panels.handle(
    'saveCustomEngine',
    async ({ id, name, type, url, modelName, key, disableThinking, setAsDefault }) => {
      try {
        const cleanName = typeof name === 'string' ? name.trim() : ''
        const cleanUrl = typeof url === 'string' ? url.trim() : ''
        const cleanModel = typeof modelName === 'string' ? modelName.trim() : ''
        const cleanKey = typeof key === 'string' ? key.trim() : ''
        if (!cleanName) return { error: '请填写引擎显示名称。' }
        if (type === 'openai') {
          if (!cleanModel) return { error: '请填写模型 ID。' }
          modelEndpoint(cleanUrl)
        } else if (type === 'libretranslate') {
          translationEndpoint(cleanUrl)
        } else {
          return { error: '不支持的引擎类型。' }
        }

        const engineId = id || `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        if (type === 'openai' && cleanKey) {
          if (cleanKey.length > 4096 || /[\r\n]/.test(cleanKey)) {
            return { error: 'API Key 格式无效。' }
          }
          const store = await readKeyStore(orca)
          store.keys[engineId] = { endpoint: modelEndpoint(cleanUrl).href, key: cleanKey }
          await writeKeyStore(orca, store)
        }

        const { activeEngine, customEngines } = await readEngineState(orca)
        const entry = {
          id: engineId,
          name: cleanName,
          type,
          url: cleanUrl,
          modelName: type === 'openai' ? cleanModel : undefined,
          disableThinking: type === 'openai' ? Boolean(disableThinking) : undefined
        }
        const nextList = [...customEngines]
        const idx = nextList.findIndex(item => item.id === engineId)
        if (idx >= 0) nextList[idx] = entry
        else nextList.push(entry)

        const nextActive = setAsDefault === false ? activeEngine : engineId
        await orca.storage.set(enginesStorageKey, {
          activeEngine: nextActive,
          customEngines: nextList
        })
        await updateStatusBar(orca)
        return { ok: true, id: engineId }
      } catch (error) {
        return { error: error?.message || '保存翻译引擎失败。' }
      }
    }
  )

  orca.panels.handle('deleteCustomEngine', async ({ engineId }) => {
    const { activeEngine, customEngines } = await readEngineState(orca)
    const nextList = customEngines.filter(item => item.id !== engineId)
    const nextActive = activeEngine === engineId ? 'libretranslate' : activeEngine
    await orca.storage.set(enginesStorageKey, {
      activeEngine: nextActive,
      customEngines: nextList
    })
    try {
      const store = await readKeyStore(orca)
      if (engineId in store.keys) {
        delete store.keys[engineId]
        await writeKeyStore(orca, store)
      }
    } catch {}
    await updateStatusBar(orca)
    return { ok: true }
  })

  orca.panels.handle('translate', async (input, { signal }) => {
    try {
      const text = input?.text
      const { settings, activeEngine, customEngines } = await readEngineState(orca)
      const chosenId = input?.engineId || input?.engine || activeEngine || 'libretranslate'
      const source = settings.source || 'en'
      const target = settings.target || 'zh'

      if (chosenId === 'mymemory') {
        return {
          engineLabel: 'MyMemory',
          text: await translateSelection(text, { engine: 'mymemory', source, target }, signal)
        }
      }
      if (chosenId === 'libretranslate') {
        return {
          engineLabel: 'LibreTranslate',
          text: await translateSelection(
            text,
            { engine: 'libretranslate', endpoint: settings.endpoint || defaultEndpoint, source, target },
            signal
          )
        }
      }
      const custom = customEngines.find(item => item.id === chosenId)
      if (!custom) {
        return { error: '未找到选中的翻译引擎，请重新选择。' }
      }
      if (custom.type === 'libretranslate') {
        return {
          engineLabel: custom.name,
          text: await translateSelection(
            text,
            { engine: 'libretranslate', endpoint: custom.url, source, target },
            signal
          )
        }
      }
      const modelKey = await readModelKey(orca, custom.url, custom.id)
      return {
        engineLabel: custom.name,
        text: await translateSelection(
          text,
          {
            engine: 'model',
            modelName: custom.modelName || custom.name,
            modelUrl: custom.url,
            modelKey,
            disableThinking: Boolean(custom.disableThinking),
            source,
            target
          },
          signal
        )
      }
    } catch (error) {
      return { error: error?.message || '翻译失败。' }
    }
  })
}
