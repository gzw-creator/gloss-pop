import { join } from 'node:path'
import { app, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { PluginSecretsStore } from '../plugins/storage/plugin-secrets-store'
import { isTrustedUIRenderer } from './ui'
import { inspectModel, modelEndpoint, translateSelection } from './gloss-pop-translation.mjs'
import type { ModelProbe } from './gloss-pop-translation.mjs'

const credentialId = 'model-api-key'
const activeModelRequests = new Map<string, AbortController>()

type StoredKeyEntry = { endpoint: string; key: string }
type StoredKeyMap = { version: 2; keys: Record<string, StoredKeyEntry> }

function vault(): PluginSecretsStore {
  return new PluginSecretsStore(join(app.getPath('userData'), 'native-secrets'), 'local.gloss-pop')
}

function trusted(event: IpcMainInvokeEvent): void {
  if (!isTrustedUIRenderer(event.sender) || event.senderFrame !== event.sender.mainFrame) {
    throw new Error('Gloss Pop request unavailable')
  }
}

function readKeyStore(): StoredKeyMap {
  const stored = vault().get(credentialId)
  if (!stored.ok) throw new Error('无法读取加密保存的 API Key。')
  if (!stored.value) return { version: 2, keys: {} }
  const parsed = JSON.parse(stored.value) as
    | StoredKeyMap
    | { endpoint?: string; key?: string }
  if (parsed && 'version' in parsed && parsed.version === 2 && parsed.keys && typeof parsed.keys === 'object') {
    return parsed
  }
  if (parsed && 'endpoint' in parsed && typeof parsed.endpoint === 'string' && typeof parsed.key === 'string') {
    return {
      version: 2,
      keys: {
        [parsed.endpoint]: { endpoint: parsed.endpoint, key: parsed.key }
      }
    }
  }
  return { version: 2, keys: {} }
}

function writeKeyStore(store: StoredKeyMap): void {
  const result = vault().set(credentialId, JSON.stringify(store))
  if (!result.ok) throw new Error('操作系统加密存储当前不可用，API Key 未保存。')
}

function readCredential(endpoint: string, engineId?: string): string | undefined {
  const store = readKeyStore()
  if (engineId) {
    const byId = store.keys[engineId]
    if (byId && byId.endpoint === endpoint) return byId.key
  }
  const byUrl = store.keys[endpoint]
  if (byUrl && byUrl.endpoint === endpoint) return byUrl.key
  for (const entry of Object.values(store.keys)) {
    if (entry.endpoint === endpoint) return entry.key
  }
  return undefined
}

export function registerGlossPopSecrets(): void {
  ipcMain.handle('gloss-pop:inspect-model', async (event, input: ModelProbe) => {
    trusted(event)
    try {
      const endpoint = modelEndpoint(input.url).href
      const key = input.key?.trim() || readCredential(endpoint, input.engineId)
      return { models: await inspectModel({ ...input, url: endpoint, key }) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Invalid model request.' }
    }
  })
  ipcMain.handle('gloss-pop:model-key-status', (event, url: string, engineId?: string) => {
    trusted(event)
    return Boolean(readCredential(modelEndpoint(url).href, engineId))
  })
  ipcMain.handle('gloss-pop:save-model-key', (event, url: string, key: string, engineId?: string) => {
    trusted(event)
    if (typeof key !== 'string' || !key.trim() || key.length > 4096 || /[\r\n]/.test(key)) {
      throw new Error('API Key 格式无效。')
    }
    const endpoint = modelEndpoint(url).href
    const store = readKeyStore()
    store.keys[engineId || endpoint] = { endpoint, key: key.trim() }
    writeKeyStore(store)
  })
  ipcMain.handle('gloss-pop:delete-model-key', (event, engineId: string) => {
    trusted(event)
    if (!engineId) return
    const store = readKeyStore()
    if (engineId in store.keys) {
      delete store.keys[engineId]
      writeKeyStore(store)
    }
  })
  ipcMain.handle('gloss-pop:cancel-model', (event, requestId?: string) => {
    trusted(event)
    const key = requestId ? `${event.sender.id}:${requestId}` : undefined
    if (key) {
      activeModelRequests.get(key)?.abort()
      activeModelRequests.delete(key)
      return
    }
    const prefix = `${event.sender.id}:`
    for (const [id, controller] of activeModelRequests.entries()) {
      if (id.startsWith(prefix)) {
        controller.abort()
        activeModelRequests.delete(id)
      }
    }
  })
  ipcMain.handle(
    'gloss-pop:translate-model',
    async (
      event,
      text: string,
      modelName: string,
      url: string,
      source: string,
      target: string,
      requestId?: string,
      engineId?: string,
      disableThinking?: boolean
    ) => {
      trusted(event)
      const endpoint = modelEndpoint(url).href
      const modelKey = readCredential(endpoint, engineId)
      const controller = new AbortController()
      const mapKey = `${event.sender.id}:${requestId ?? 'default'}`
      activeModelRequests.get(mapKey)?.abort()
      activeModelRequests.set(mapKey, controller)
      try {
        return await translateSelection(
          text,
          {
            engine: 'model',
            modelName,
            modelUrl: endpoint,
            modelKey,
            disableThinking: Boolean(disableThinking),
            source,
            target
          },
          controller.signal
        )
      } finally {
        if (activeModelRequests.get(mapKey) === controller) {
          activeModelRequests.delete(mapKey)
        }
      }
    }
  )
}
