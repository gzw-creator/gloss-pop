import { defaultEndpoint, translationEndpoint } from './translation.mjs'
import { selectLanguage } from './languages.js'
import { installPluginLanguage, setUiLanguage, t } from './i18n.js'
import { createModelTools } from './model-tools.js'

const shortcutBadge = document.querySelector('#shortcut-badge')
const enginePills = document.querySelector('#engine-pills')
const customList = document.querySelector('#custom-list')
const addEngineBtn = document.querySelector('#add-engine-btn')
const engineForm = document.querySelector('#engine-form')
const newType = document.querySelector('#new-type')
const newName = document.querySelector('#new-name')
const newModelField = document.querySelector('#new-model-field')
const newModel = document.querySelector('#new-model')
const newUrl = document.querySelector('#new-url')
const newKeyField = document.querySelector('#new-key-field')
const newKey = document.querySelector('#new-key')
const newThinkingField = document.querySelector('#new-thinking-field')
const newDisableThinking = document.querySelector('#new-disable-thinking')
const saveEngineBtn = document.querySelector('#save-engine-btn')
const cancelEngineBtn = document.querySelector('#cancel-engine-btn')
const engineFormStatus = document.querySelector('#engine-form-status')

const generalForm = document.querySelector('#general-form')
const endpointEl = document.querySelector('#endpoint')
const sourceLangEl = document.querySelector('#source-lang')
const targetLangEl = document.querySelector('#target-lang')
const shortcutEl = document.querySelector('#shortcut')
const autoTranslateEl = document.querySelector('#auto-translate')
const saveGeneralBtn = document.querySelector('#save-general-btn')
const saveStatus = document.querySelector('#save-status')

const testInput = document.querySelector('#test-input')
const testBtn = document.querySelector('#test-btn')
const copyTestBtn = document.querySelector('#copy-test-btn')
const testOutput = document.querySelector('#test-output')

const modifiers = ['Ctrl', 'Alt', 'Shift', 'Meta']
let editingEngineId = null
let state = { activeEngine: 'libretranslate', customEngines: [], keyStatus: {}, settings: {} }
let lastTranslated = ''
let activeTestAbort
let refreshGeneration = 0
let generalRevision = 0
let savedGeneralRevision = 0

function normalizeShortcut(value) {
  const parts = typeof value === 'string' ? value.split('+').map(part => part.trim().toUpperCase()) : []
  const key = parts.pop()
  const active = modifiers.filter(m => parts.includes(m.toUpperCase()))
  if (!active.length || active.length !== parts.length || !/^[A-Z0-9]$/.test(key ?? '')) {
    return undefined
  }
  return [...active, key].join('+')
}

function syncNewTypeFields() {
  const isOpenAI = newType.value === 'openai'
  newModelField.hidden = !isOpenAI
  newKeyField.hidden = !isOpenAI
  newThinkingField.hidden = !isOpenAI
  modelTools.setVisible(isOpenAI)
  newUrl.placeholder = isOpenAI
    ? t('例如 https://api.openai.com/v1 或 http://127.0.0.1:8000/v1')
    : t('例如 http://127.0.0.1:5000')
}

function showEngineForm(existing) {
  modelTools.reset()
  editingEngineId = existing?.id || null
  engineFormStatus.textContent = ''
  newType.value = existing?.type || 'openai'
  newName.value = existing?.name || ''
  newModel.value = existing?.modelName || ''
  newUrl.value = existing?.url || ''
  newKey.value = ''
  newKey.placeholder =
    existing && state.keyStatus?.[existing.id] ? t('已加密保存，留空继续使用') : t('本地/局域网模型可留空，填写后加密保存')
  newDisableThinking.checked = Boolean(existing?.disableThinking)
  syncNewTypeFields()
  engineForm.hidden = false
  newName.focus()
}

function hideEngineForm() {
  modelTools.reset()
  editingEngineId = null
  engineForm.hidden = true
  engineFormStatus.textContent = ''
}

function renderState() {
  const s = state.settings || {}
  setUiLanguage(s.uiLanguage)
  shortcutBadge.textContent = s.shortcut || 'Ctrl+Alt+F'
  const dirty = generalRevision !== savedGeneralRevision
  if (!dirty) {
    endpointEl.value = s.endpoint || defaultEndpoint
    shortcutEl.value = s.shortcut || 'Ctrl+Alt+F'
    autoTranslateEl.checked = Boolean(s.autoTranslateOnSelect)
  }
  selectLanguage(sourceLangEl, dirty ? sourceLangEl.value : s.source, 'en')
  selectLanguage(targetLangEl, dirty ? targetLangEl.value : s.target, 'zh')

  const allOptions = [
    { id: 'libretranslate', label: 'LibreTranslate' },
    { id: 'mymemory', label: 'MyMemory' },
    ...(state.customEngines || []).map(item => ({ id: item.id, label: item.name }))
  ]

  enginePills.replaceChildren()
  for (const option of allOptions) {
    const active = state.activeEngine === option.id
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = active ? 'primary' : ''
    btn.textContent = active ? `✓ ${option.label}` : option.label
    btn.addEventListener('click', async () => {
      await window.orca.plugin.request('setActiveEngine', { engineId: option.id })
      await refreshState()
    })
    enginePills.append(btn)
  }

  customList.replaceChildren()
  if (!state.customEngines?.length) {
    const empty = document.createElement('div')
    empty.className = 'empty-hint'
    empty.textContent = t('尚未添加自定义引擎。点击右上角「+ 新增翻译引擎」可配置多个大模型或自托管服务。')
    customList.append(empty)
  } else {
    for (const item of state.customEngines) {
      const row = document.createElement('div')
      row.className = 'engine-row'

      const info = document.createElement('div')
      info.className = 'engine-info'
      const title = document.createElement('div')
      title.className = 'engine-name'
      title.textContent = item.name + (state.activeEngine === item.id ? t('（当前默认）') : '')
      const meta = document.createElement('div')
      meta.className = 'engine-meta'
      meta.textContent =
        item.type === 'openai'
          ? `OpenAI 兼容 · ${item.modelName || ''} · ${item.url}`
          : `LibreTranslate · ${item.url}`
      info.append(title, meta)

      const editBtn = document.createElement('button')
      editBtn.type = 'button'
      editBtn.textContent = t('编辑')
      editBtn.addEventListener('click', () => showEngineForm(item))

      const delBtn = document.createElement('button')
      delBtn.type = 'button'
      delBtn.textContent = t('删除')
      delBtn.addEventListener('click', async () => {
        await window.orca.plugin.request('deleteCustomEngine', { engineId: item.id })
        await refreshState()
      })

      row.append(info, editBtn, delBtn)
      customList.append(row)
    }
  }
}

async function refreshState() {
  const generation = ++refreshGeneration
  const next = await window.orca.plugin.request('getState')
  if (generation !== refreshGeneration) return
  state = next
  renderState()
}

newType.addEventListener('change', syncNewTypeFields)
addEngineBtn.addEventListener('click', () => showEngineForm())
cancelEngineBtn.addEventListener('click', hideEngineForm)

engineForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (saveEngineBtn.disabled) return
  engineFormStatus.textContent = ''
  saveEngineBtn.disabled = true
  try {
    const res = await window.orca.plugin.request('saveCustomEngine', {
      id: editingEngineId,
      name: newName.value,
      type: newType.value,
      modelName: newModel.value,
      url: newUrl.value,
      key: newKey.value,
      disableThinking: newDisableThinking.checked,
      setAsDefault: true
    })
    if (res?.error) {
      engineFormStatus.textContent = t(res.error)
      return
    }
    hideEngineForm()
    await refreshState()
  } catch (error) {
    engineFormStatus.textContent = error?.message ? t(error.message) : t('保存失败。')
  } finally {
    saveEngineBtn.disabled = false
  }
})

generalForm.addEventListener('input', event => {
  if ([endpointEl, sourceLangEl, targetLangEl, shortcutEl, autoTranslateEl].includes(event.target)) {
    generalRevision++
  }
})

generalForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (saveGeneralBtn.disabled) return
  saveStatus.textContent = ''
  const chord = normalizeShortcut(shortcutEl.value)
  if (!chord) {
    saveStatus.textContent = t('快捷键格式无效，例如 Ctrl+Alt+F。')
    return
  }
  const endpoint = endpointEl.value.trim() || defaultEndpoint
  try {
    translationEndpoint(endpoint)
  } catch {
    saveStatus.textContent = t('请输入 HTTPS 地址或本机 HTTP 地址。')
    return
  }
  const revision = generalRevision
  const settings = {
    endpoint,
    source: sourceLangEl.value.trim() || 'en',
    target: targetLangEl.value.trim() || 'zh',
    shortcut: chord,
    autoTranslateOnSelect: autoTranslateEl.checked
  }
  saveGeneralBtn.disabled = true
  try {
    for (const [key, value] of Object.entries(settings)) {
      await window.orca.settings.set(key, value)
    }
    savedGeneralRevision = revision
    await refreshState()
    saveStatus.textContent = t('已保存。')
  } catch (error) {
    saveStatus.textContent = error?.message ? t(error.message) : t('保存失败。')
  } finally {
    saveGeneralBtn.disabled = false
  }
})

testBtn.addEventListener('click', async () => {
  const text = testInput.value.trim()
  if (!text) return
  activeTestAbort?.abort()
  const controller = new AbortController()
  activeTestAbort = controller
  lastTranslated = ''
  copyTestBtn.disabled = true
  testOutput.textContent = t('正在翻译…')
  try {
    const result = await window.orca.plugin.request('translate', { text }, { signal: controller.signal })
    if (activeTestAbort !== controller) return
    if (result?.text) {
      lastTranslated = result.text
      testOutput.textContent = result.text
      copyTestBtn.disabled = false
    } else {
      testOutput.textContent = result?.error ? t(result.error) : t('翻译服务未返回译文。')
    }
  } catch {
    if (activeTestAbort !== controller) return
    testOutput.textContent = t('无法连接 Gloss Pop worker，请检查插件权限与状态。')
  }
})

copyTestBtn.addEventListener('click', async () => {
  if (!lastTranslated) return
  try {
    await navigator.clipboard.writeText(lastTranslated)
    copyTestBtn.textContent = t('已复制')
    window.setTimeout(() => {
      copyTestBtn.textContent = t('复制译文')
    }, 1500)
  } catch {
    copyTestBtn.textContent = t('复制失败')
  }
})

installPluginLanguage(window.orca.settings)
const modelTools = createModelTools({
  read: () => ({
    url: newUrl.value.trim(), modelName: newModel.value.trim(), key: newKey.value,
    disableThinking: newDisableThinking.checked, engineId: editingEngineId ?? undefined
  }),
  request: input => window.orca.plugin.request('inspectModel', input, { timeoutMs: 50000 }),
  model: newModel,
  status: engineFormStatus
})
engineForm.insertBefore(modelTools.root, engineForm.lastElementChild)
for (const input of [newUrl, newKey]) input.addEventListener('input', modelTools.reset)
window.orca.settings.onDidChange(() => void refreshState())
window.orca.storage.onDidChange(() => void refreshState())

refreshState().catch(() => {
  saveStatus.textContent = t('无法读取 Gloss Pop 配置，请确认已批准 settings/secrets/storage 权限。')
})
