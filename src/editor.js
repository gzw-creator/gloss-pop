import { defaultEndpoint, translationEndpoint } from './translation.mjs'
import { selectLanguage } from './languages.js'
import { installPluginLanguage, languageChanged, setUiLanguage, t } from './i18n.js'
import { createModelTools } from './model-tools.js'

const source = document.querySelector('#source')
const mirror = document.querySelector('#mirror')
const popup = document.querySelector('#popup')
const popupEngine = document.querySelector('#popup-engine')
const copyBtn = document.querySelector('#copy-translation')
const popupSettingsBtn = document.querySelector('#popup-settings')
const engineSwitcher = document.querySelector('#engine-switcher')
const status = document.querySelector('#status')
const original = document.querySelector('#original')
const translation = document.querySelector('#translation')
const shortcutLabel = document.querySelector('#shortcut')
const translateNowBtn = document.querySelector('#translate-now')
const openSettingsBtn = document.querySelector('#open-settings')

const quickBar = document.querySelector('#quick-bar')
const quickTranslateBtn = document.querySelector('#quick-translate')
const quickSettingsBtn = document.querySelector('#quick-settings')
const contextMenu = document.querySelector('#context-menu')

const settingsBackdrop = document.querySelector('#settings-backdrop')
const settingsCloseBtn = document.querySelector('#settings-close')
const cfgEnginePills = document.querySelector('#cfg-engine-pills')
const addEngineForm = document.querySelector('#add-engine-form')
const cfgNewType = document.querySelector('#cfg-new-type')
const cfgNewName = document.querySelector('#cfg-new-name')
const cfgNewModelField = document.querySelector('#cfg-new-model-field')
const cfgNewModel = document.querySelector('#cfg-new-model')
const cfgNewUrl = document.querySelector('#cfg-new-url')
const cfgNewKeyField = document.querySelector('#cfg-new-key-field')
const cfgNewKey = document.querySelector('#cfg-new-key')
const cfgNewThinkingField = document.querySelector('#cfg-new-thinking-field')
const cfgNewDisableThinking = document.querySelector('#cfg-new-disable-thinking')
const cfgAddSave = document.querySelector('#cfg-add-save')
const cfgAddError = document.querySelector('#cfg-add-error')

const settingsForm = document.querySelector('#settings-form')
const cfgEndpoint = document.querySelector('#cfg-endpoint')
const cfgSource = document.querySelector('#cfg-source')
const cfgTarget = document.querySelector('#cfg-target')
const cfgShortcut = document.querySelector('#cfg-shortcut')
const cfgAutoTranslate = document.querySelector('#cfg-auto-translate')
const cfgSave = document.querySelector('#cfg-save')
const cfgCancel = document.querySelector('#cfg-cancel')
const cfgError = document.querySelector('#cfg-error')

const modifiers = ['Ctrl', 'Alt', 'Shift', 'Meta']
const defaultShortcut = 'Ctrl+Alt+F'

let shortcut = defaultShortcut
let state = { activeEngine: 'libretranslate', customEngines: [], keyStatus: {}, settings: {} }
let refreshGeneration = 0
let shownSelection
let currentTranslationText = ''
let pointerSelecting = false
let quickTimer
let copyResetTimer

function normalizeShortcut(value) {
  const parts = typeof value === 'string' ? value.split('+').map(part => part.trim().toUpperCase()) : []
  const key = parts.pop()
  const active = modifiers.filter(modifier => parts.includes(modifier.toUpperCase()))
  const valid = active.length > 0 && active.length === parts.length && /^[A-Z0-9]$/.test(key ?? '')
  return valid ? [...active, key].join('+') : undefined
}

function setShortcut(value) {
  const normalized = normalizeShortcut(value)
  shortcut = normalized || defaultShortcut
  shortcutLabel.textContent = shortcut
  status.textContent = normalized ? '' : t('快捷键格式无效，已使用默认键。')
}

function eventShortcut(event) {
  const active = [event.ctrlKey, event.altKey, event.shiftKey, event.metaKey]
  return [...modifiers.filter((_, index) => active[index]), event.key.toUpperCase()].join('+')
}

function allEngines() {
  return [
    { id: 'libretranslate', label: 'LibreTranslate' },
    { id: 'mymemory', label: 'MyMemory' },
    ...(state.customEngines || []).map(item => ({ id: item.id, label: item.name }))
  ]
}

function labelForEngine(id) {
  return allEngines().find(item => item.id === id)?.label || 'LibreTranslate'
}

function closeContextMenu() {
  contextMenu.hidden = true
}

function closeQuickBar() {
  window.clearTimeout(quickTimer)
  quickTimer = undefined
  quickBar.hidden = true
}

function closePopup() {
  shownSelection?.request.abort()
  shownSelection = undefined
  currentTranslationText = ''
  copyBtn.disabled = true
  popup.hidden = true
}

function caretCoordinates(end) {
  const editor = source.getBoundingClientRect()
  mirror.style.width = `${source.clientWidth}px`
  mirror.textContent = source.value + '\u200b'
  const range = document.createRange()
  range.setStart(mirror.firstChild, Math.min(end, source.value.length))
  range.collapse(true)
  const caret = range.getBoundingClientRect()
  const x = editor.left + caret.left - source.scrollLeft
  const y = editor.top + caret.bottom - source.scrollTop
  const lineHeight = caret.height || 20
  mirror.textContent = ''
  return { x, y, lineHeight }
}

function positionElementAtEnd(element, end) {
  const { x, y, lineHeight } = caretCoordinates(end)
  const maxLeft = Math.max(8, document.documentElement.clientWidth - element.offsetWidth - 8)
  const maxTop = Math.max(8, document.documentElement.clientHeight - element.offsetHeight - 8)
  const top = y + 6 <= maxTop ? y + 6 : y - lineHeight - element.offsetHeight - 6
  element.style.left = `${Math.min(maxLeft, Math.max(8, x))}px`
  element.style.top = `${Math.min(maxTop, Math.max(8, top))}px`
}

function getSelectedRange() {
  const start = source.selectionStart
  const end = source.selectionEnd
  const text = source.value.slice(start, end)
  if (!text.trim()) return undefined
  return { start, end, text }
}

function renderEngineSwitcher(activeId) {
  engineSwitcher.replaceChildren()
  const caption = document.createElement('span')
  caption.textContent = t('换引擎：')
  caption.style.opacity = '0.75'
  engineSwitcher.append(caption)
  for (const engine of allEngines()) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'toolbar-btn'
    btn.textContent = engine.label
    if (engine.id === activeId) {
      btn.style.fontWeight = '600'
      btn.style.borderColor = 'currentColor'
    }
    btn.addEventListener('click', () => {
      if (shownSelection) {
        triggerTranslate(engine.id, {
          start: shownSelection.start,
          end: shownSelection.end,
          text: shownSelection.text
        })
      }
    })
    engineSwitcher.append(btn)
  }
}

function triggerTranslate(overrideEngineId, rangeOverride) {
  const range = rangeOverride || getSelectedRange()
  if (!range) return false

  closeContextMenu()
  closeQuickBar()
  closePopup()

  const activeId = overrideEngineId || state.activeEngine || 'libretranslate'
  const selection = { ...range, request: new AbortController() }
  shownSelection = selection
  popupEngine.textContent = `Gloss Pop · ${labelForEngine(activeId)}`
  original.textContent = range.text
  translation.textContent = t('正在翻译…')
  copyBtn.textContent = t('复制译文')
  copyBtn.disabled = true
  renderEngineSwitcher(activeId)
  popup.hidden = false
  positionElementAtEnd(popup, range.end)

  window.orca.plugin
    .request(
      'translate',
      overrideEngineId ? { text: range.text, engineId: overrideEngineId } : { text: range.text },
      { signal: selection.request.signal }
    )
    .then(result => {
      if (shownSelection !== selection) return
      if (result?.engineLabel) {
        popupEngine.textContent = `Gloss Pop · ${result.engineLabel}`
      }
      if (result?.text) {
        currentTranslationText = result.text
        translation.textContent = result.text
        copyBtn.disabled = false
      } else {
        currentTranslationText = ''
        translation.textContent = result?.error ? t(result.error) : t('翻译服务未返回译文。')
        copyBtn.disabled = true
      }
      positionElementAtEnd(popup, range.end)
    })
    .catch(() => {
      if (shownSelection !== selection) return
      currentTranslationText = ''
      translation.textContent = t('无法启动翻译服务，请检查 Gloss Pop 插件状态。')
      copyBtn.disabled = true
      positionElementAtEnd(popup, range.end)
    })
  return true
}

function scheduleSelectionBar() {
  window.clearTimeout(quickTimer)
  quickTimer = undefined
  if (!settingsBackdrop.hidden || pointerSelecting || !popup.hidden) return
  const range = getSelectedRange()
  if (!range) {
    closeQuickBar()
    return
  }
  const auto = Boolean(state.settings?.autoTranslateOnSelect)
  quickTimer = window.setTimeout(() => {
    quickTimer = undefined
    if (!settingsBackdrop.hidden || pointerSelecting || !popup.hidden) return
    const live = getSelectedRange()
    if (!live) {
      closeQuickBar()
      return
    }
    if (auto) {
      triggerTranslate(undefined, live)
      return
    }
    quickBar.hidden = false
    positionElementAtEnd(quickBar, live.end)
  }, auto ? 240 : 120)
}

function renderModalPills() {
  cfgEnginePills.replaceChildren()
  for (const engine of allEngines()) {
    const active = state.activeEngine === engine.id
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = active ? 'toolbar-btn primary' : 'toolbar-btn'
    btn.textContent = active ? `✓ ${engine.label}` : engine.label
    btn.addEventListener('click', async () => {
      await window.orca.plugin.request('setActiveEngine', { engineId: engine.id })
      await refreshState()
      renderModalPills()
    })
    cfgEnginePills.append(btn)
  }
}

function syncNewTypeFields() {
  const isOpenAI = cfgNewType.value === 'openai'
  cfgNewModelField.hidden = !isOpenAI
  cfgNewKeyField.hidden = !isOpenAI
  cfgNewThinkingField.hidden = !isOpenAI
  modelTools.setVisible(isOpenAI)
}

function openSettingsModal() {
  closeContextMenu()
  closeQuickBar()
  cfgError.textContent = ''
  cfgAddError.textContent = ''
  const s = state.settings || {}
  cfgEndpoint.value = s.endpoint || defaultEndpoint
  selectLanguage(cfgSource, s.source, 'en')
  selectLanguage(cfgTarget, s.target, 'zh')
  cfgShortcut.value = s.shortcut || defaultShortcut
  cfgAutoTranslate.checked = Boolean(s.autoTranslateOnSelect)
  syncNewTypeFields()
  renderModalPills()
  settingsBackdrop.hidden = false
}

function closeSettingsModal() {
  modelTools.reset()
  settingsBackdrop.hidden = true
  source.focus()
}

cfgNewType.addEventListener('change', syncNewTypeFields)
settingsCloseBtn.addEventListener('click', closeSettingsModal)
cfgCancel.addEventListener('click', closeSettingsModal)
settingsBackdrop.addEventListener('click', event => {
  if (event.target === settingsBackdrop) closeSettingsModal()
})

addEngineForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (cfgAddSave.disabled) return
  cfgAddError.textContent = ''
  cfgAddSave.disabled = true
  try {
    const res = await window.orca.plugin.request('saveCustomEngine', {
      name: cfgNewName.value,
      type: cfgNewType.value,
      modelName: cfgNewModel.value,
      url: cfgNewUrl.value,
      key: cfgNewKey.value,
      disableThinking: cfgNewDisableThinking.checked,
      setAsDefault: true
    })
    if (res?.error) {
      cfgAddError.textContent = t(res.error)
      return
    }
    cfgNewName.value = ''
    cfgNewModel.value = ''
    cfgNewUrl.value = ''
    cfgNewKey.value = ''
    cfgAddError.textContent = t('已添加并设为默认引擎。')
    await refreshState()
    renderModalPills()
  } catch (error) {
    cfgAddError.textContent = error?.message ? t(error.message) : t('添加引擎失败。')
  } finally {
    cfgAddSave.disabled = false
  }
})

settingsForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (cfgSave.disabled) return
  cfgError.textContent = ''
  const chord = normalizeShortcut(cfgShortcut.value)
  if (!chord) {
    cfgError.textContent = t('请输入类似 Ctrl+Alt+F 的组合键。')
    return
  }
  const endpoint = cfgEndpoint.value.trim() || defaultEndpoint
  try {
    translationEndpoint(endpoint)
  } catch {
    cfgError.textContent = t('请输入 HTTPS 服务地址，或本机 HTTP 地址。')
    return
  }
  const settings = {
    endpoint,
    source: cfgSource.value.trim() || 'en',
    target: cfgTarget.value.trim() || 'zh',
    shortcut: chord,
    autoTranslateOnSelect: cfgAutoTranslate.checked
  }
  cfgSave.disabled = true
  try {
    for (const [key, value] of Object.entries(settings)) {
      await window.orca.settings.set(key, value)
    }
    await refreshState()
    cfgError.textContent = t('已保存。')
  } catch (error) {
    cfgError.textContent = error?.message ? t(error.message) : t('保存设置失败。')
  } finally {
    cfgSave.disabled = false
  }
})

for (const btn of [translateNowBtn, quickTranslateBtn]) {
  btn.addEventListener('mousedown', event => event.preventDefault())
  btn.addEventListener('click', () => {
    if (!triggerTranslate()) {
      status.textContent = t('请先在文本中划选需要翻译的内容。')
    }
  })
}

for (const btn of [openSettingsBtn, quickSettingsBtn, popupSettingsBtn]) {
  btn.addEventListener('mousedown', event => event.preventDefault())
  btn.addEventListener('click', openSettingsModal)
}

copyBtn.addEventListener('mousedown', event => event.preventDefault())
copyBtn.addEventListener('click', async () => {
  if (!currentTranslationText) return
  try {
    await navigator.clipboard.writeText(currentTranslationText)
    copyBtn.textContent = t('已复制')
    window.clearTimeout(copyResetTimer)
    copyResetTimer = window.setTimeout(() => {
      copyBtn.textContent = t('复制译文')
    }, 1500)
  } catch {
    copyBtn.textContent = t('复制失败')
  }
})

source.addEventListener('contextmenu', event => {
  event.preventDefault()
  closeQuickBar()
  const range = getSelectedRange()
  contextMenu.replaceChildren()
  if (range) {
    for (const engine of allEngines()) {
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'menu-item'
      item.setAttribute('role', 'menuitem')
      item.textContent = `${t('翻译选区')} · ${engine.label}`
      item.addEventListener('click', () => triggerTranslate(engine.id, range))
      contextMenu.append(item)
    }
    const sep = document.createElement('div')
    sep.className = 'menu-sep'
    contextMenu.append(sep)
  }
  const settingsItem = document.createElement('button')
  settingsItem.type = 'button'
  settingsItem.className = 'menu-item'
  settingsItem.setAttribute('role', 'menuitem')
  settingsItem.textContent = t('Gloss Pop · 翻译引擎与设置')
  settingsItem.addEventListener('click', openSettingsModal)
  contextMenu.append(settingsItem)

  contextMenu.hidden = false
  const maxLeft = Math.max(8, document.documentElement.clientWidth - contextMenu.offsetWidth - 8)
  const maxTop = Math.max(8, document.documentElement.clientHeight - contextMenu.offsetHeight - 8)
  contextMenu.style.left = `${Math.min(maxLeft, Math.max(8, event.clientX))}px`
  contextMenu.style.top = `${Math.min(maxTop, Math.max(8, event.clientY))}px`
})

source.addEventListener('pointerdown', event => {
  if (event.button === 0) {
    pointerSelecting = true
    closeQuickBar()
    closeContextMenu()
  }
})
const endPointerSelect = () => {
  if (!pointerSelecting) return
  pointerSelecting = false
  scheduleSelectionBar()
}
document.addEventListener('pointerup', endPointerSelect)
document.addEventListener('pointercancel', endPointerSelect)
document.addEventListener('pointerdown', event => {
  const target = event.target
  if (!contextMenu.hidden && !contextMenu.contains(target)) {
    closeContextMenu()
  }
  if (!popup.hidden && settingsBackdrop.hidden && !popup.contains(target) && !quickBar.contains(target)) {
    closePopup()
  }
  if (!quickBar.hidden && !quickBar.contains(target) && target !== source) {
    closeQuickBar()
  }
})

source.addEventListener('keydown', event => {
  if (event.isComposing || event.getModifierState('AltGraph') || !event.cancelable) return
  if (eventShortcut(event) !== shortcut) return
  const range = getSelectedRange()
  if (!range) return
  event.preventDefault()
  event.stopPropagation()
  if (event.repeat) return
  triggerTranslate(undefined, range)
})

source.addEventListener('selectionchange', () => {
  if (shownSelection && (source.selectionStart !== shownSelection.start || source.selectionEnd !== shownSelection.end)) {
    closePopup()
  }
  scheduleSelectionBar()
})
source.addEventListener('scroll', () => {
  closePopup()
  closeQuickBar()
  closeContextMenu()
})
window.addEventListener('resize', () => {
  closePopup()
  closeQuickBar()
  closeContextMenu()
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.isComposing) {
    if (!settingsBackdrop.hidden) {
      event.preventDefault()
      event.stopPropagation()
      closeSettingsModal()
      return
    }
    if (!contextMenu.hidden) {
      event.preventDefault()
      closeContextMenu()
      return
    }
    if (!popup.hidden || !quickBar.hidden) {
      event.preventDefault()
      event.stopPropagation()
      closePopup()
      closeQuickBar()
      source.focus()
    }
  }
})
document.querySelector('#close').addEventListener('click', () => {
  closePopup()
  source.focus()
})

async function refreshState() {
  const generation = ++refreshGeneration
  const next = await window.orca.plugin.request('getState')
  if (generation !== refreshGeneration) return
  state = next
  setUiLanguage(state.settings?.uiLanguage)
  setShortcut(state.settings?.shortcut ?? defaultShortcut)
}

async function connect() {
  const host = window.orca
  const session = await host.document.session({ debounceMs: 0 })

  function showDocument(text) {
    source.value = text
    source.readOnly = session.readOnly
    closePopup()
    closeQuickBar()
  }

  showDocument(session.value)
  session.onReplace(showDocument)
  source.addEventListener('input', () => {
    closePopup()
    closeQuickBar()
    const previous = session.value
    // A textarea normalizes line endings to LF. Keep a CRLF file in CRLF.
    const text = previous.includes('\r\n') && !previous.replaceAll('\r\n', '').includes('\n')
      ? source.value.replaceAll('\n', '\r\n')
      : source.value
    session.change(text)
    session.flush().catch(() => {
      status.textContent = t('Orca 未接受本次编辑。')
    })
  })
  window.addEventListener('pagehide', () => session.dispose(), { once: true })

  host.settings.onDidChange(() => void refreshState())
  host.storage.onDidChange(() => void refreshState())
  await refreshState()
}

installPluginLanguage(window.orca.settings)
const modelTools = createModelTools({
  read: () => ({
    url: cfgNewUrl.value.trim(), modelName: cfgNewModel.value.trim(), key: cfgNewKey.value,
    disableThinking: cfgNewDisableThinking.checked
  }),
  request: input => window.orca.plugin.request('inspectModel', input, { timeoutMs: 50000 }),
  model: cfgNewModel,
  status: cfgAddError
})
const engineForm = document.querySelector('#add-engine-form')
engineForm.insertBefore(modelTools.root, engineForm.lastElementChild)
for (const input of [cfgNewUrl, cfgNewKey]) input.addEventListener('input', modelTools.reset)
window.addEventListener(languageChanged, () => {
  selectLanguage(cfgSource, cfgSource.value, 'en')
  selectLanguage(cfgTarget, cfgTarget.value, 'zh')
})
connect().catch(() => {
  status.textContent = t('无法连接 Orca 编辑器或读取插件设置。')
})
