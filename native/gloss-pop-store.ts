import iconUrl from './gloss-pop-icon.png'
import { selectLanguage } from './languages.js'
import { bindMarkup, createLanguageSelect, setUiLanguage, t, uiLanguageKey } from './i18n.js'
import { createModelTools, type ModelToolInput } from './model-tools.js'
import { defaultEndpoint, modelEndpoint, translateSelection, translationEndpoint } from './gloss-pop-translation.mjs'

export const shortcutSettingKey = 'gloss-pop.selection-shortcut'
export const translationSettingKey = 'gloss-pop.translation'
export const settingsChangedEvent = 'gloss-pop-settings-changed'
export const defaultShortcut = 'Ctrl+Alt+F'
export const uiFontFamily =
  'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'

const modifierNames = ['Ctrl', 'Alt', 'Shift', 'Meta']

export type CustomEngineType = 'openai' | 'libretranslate'

export interface CustomEngine {
  id: string
  name: string
  type: CustomEngineType
  url: string
  modelName?: string
  disableThinking?: boolean
}

export interface GlossPopConfig {
  engine: string
  endpoint: string
  source: string
  target: string
  autoTranslateOnSelect: boolean
  customEngines: CustomEngine[]
}

export interface EngineOption {
  id: string
  label: string
  kind: 'libretranslate' | 'mymemory' | 'custom-openai' | 'custom-libretranslate'
  custom?: CustomEngine
}

export type ModelSecretsBridge = {
  inspectModel(input: ModelToolInput): Promise<{ models?: string[]; error?: string }>
  hasModelKey(url: string, engineId?: string): Promise<boolean>
  saveModelKey(url: string, key: string, engineId?: string): Promise<void>
  deleteModelKey?(engineId: string): Promise<void>
  cancelModel?(requestId?: string): Promise<void>
  translateModel(
    text: string,
    name: string,
    url: string,
    source: string,
    target: string,
    requestId?: string,
    engineId?: string,
    disableThinking?: boolean
  ): Promise<string>
}

export const glossPopIconUrl = iconUrl

export function getModelSecrets(): ModelSecretsBridge | undefined {
  return (window as Window & { glossPopSecrets?: ModelSecretsBridge }).glossPopSecrets
}

export function keyChord(event: KeyboardEvent): string {
  const pressed = [event.ctrlKey, event.altKey, event.shiftKey, event.metaKey]
  return [...modifierNames.filter((_, index) => pressed[index]), event.key.toUpperCase()].join('+')
}

export function normalizeChord(value: string): string | undefined {
  const parts = value.toUpperCase().split('+').map((part) => part.trim())
  const key = parts.pop()
  const modifiers = modifierNames.filter((name) => parts.includes(name.toUpperCase()))
  if (!key || !/^[A-Z0-9]$/.test(key) || !modifiers.length || modifiers.length !== parts.length) {
    return undefined
  }
  return [...modifiers, key].join('+')
}

export function readShortcut(): string {
  const raw = localStorage.getItem(shortcutSettingKey)
  if (!raw) return defaultShortcut
  return normalizeChord(raw) ?? defaultShortcut
}

export function writeShortcut(chord: string): void {
  localStorage.setItem(shortcutSettingKey, chord)
}

export function readConfig(): GlossPopConfig {
  try {
    const raw = JSON.parse(localStorage.getItem(translationSettingKey) ?? '{}') ?? {}
    let customEngines: CustomEngine[] = Array.isArray(raw.customEngines)
      ? raw.customEngines
          .filter(
            (item: unknown): item is CustomEngine =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as CustomEngine).id === 'string' &&
              typeof (item as CustomEngine).name === 'string' &&
              typeof (item as CustomEngine).url === 'string' &&
              ((item as CustomEngine).type === 'openai' || (item as CustomEngine).type === 'libretranslate')
          )
          .map((item: CustomEngine) => ({
            id: item.id,
            name: item.name,
            type: item.type,
            url: item.url,
            modelName: item.modelName,
            disableThinking: Boolean(item.disableThinking)
          }))
      : []

    let activeEngine = typeof raw.engine === 'string' && raw.engine ? raw.engine : 'libretranslate'

    // Migrate legacy single custom model fields transparently.
    if (raw.modelName && raw.modelUrl && !customEngines.some((item) => item.id === 'legacy-model')) {
      const legacyId = 'legacy-model'
      customEngines.push({
        id: legacyId,
        name: String(raw.modelName),
        type: 'openai',
        url: String(raw.modelUrl),
        modelName: String(raw.modelName),
        disableThinking: false
      })
      if (activeEngine === 'model') {
        activeEngine = legacyId
      }
    }

    if (
      activeEngine !== 'libretranslate' &&
      activeEngine !== 'mymemory' &&
      !customEngines.some((item) => item.id === activeEngine)
    ) {
      activeEngine = 'libretranslate'
    }

    return {
      engine: activeEngine,
      endpoint: typeof raw.endpoint === 'string' && raw.endpoint.trim() ? raw.endpoint.trim() : defaultEndpoint,
      source: typeof raw.source === 'string' && raw.source.trim() ? raw.source.trim() : 'en',
      target: typeof raw.target === 'string' && raw.target.trim() ? raw.target.trim() : 'zh',
      autoTranslateOnSelect: Boolean(raw.autoTranslateOnSelect),
      customEngines
    }
  } catch {
    return {
      engine: 'libretranslate',
      endpoint: defaultEndpoint,
      source: 'en',
      target: 'zh',
      autoTranslateOnSelect: false,
      customEngines: []
    }
  }
}

export function writeConfig(config: GlossPopConfig): void {
  localStorage.setItem(translationSettingKey, JSON.stringify(config))
  window.dispatchEvent(new Event(settingsChangedEvent))
}

export function listEngineOptions(config: GlossPopConfig = readConfig()): EngineOption[] {
  const options: EngineOption[] = [
    { id: 'libretranslate', label: 'LibreTranslate', kind: 'libretranslate' },
    { id: 'mymemory', label: 'MyMemory', kind: 'mymemory' }
  ]
  for (const custom of config.customEngines) {
    options.push({
      id: custom.id,
      label: custom.name,
      kind: custom.type === 'openai' ? 'custom-openai' : 'custom-libretranslate',
      custom
    })
  }
  return options
}

export function getEngineLabel(engineId: string, config: GlossPopConfig = readConfig()): string {
  const found = listEngineOptions(config).find((option) => option.id === engineId)
  return found ? found.label : 'LibreTranslate'
}

export async function translateWithEngine(
  text: string,
  engineId?: string,
  signal?: AbortSignal,
  requestId?: string
): Promise<{ engineLabel: string; translated: string }> {
  const config = readConfig()
  const chosenId = engineId || config.engine || 'libretranslate'
  const option = listEngineOptions(config).find((item) => item.id === chosenId) ?? {
    id: 'libretranslate',
    label: 'LibreTranslate',
    kind: 'libretranslate' as const
  }

  if (option.kind === 'custom-openai' && option.custom) {
    const secrets = getModelSecrets()
    if (secrets) {
      const translated = await secrets.translateModel(
        text,
        option.custom.modelName || option.custom.name,
        option.custom.url,
        config.source,
        config.target,
        requestId,
        option.custom.id,
        Boolean(option.custom.disableThinking)
      )
      return { engineLabel: option.label, translated }
    }
    const translated = await translateSelection(
      text,
      {
        engine: 'model',
        modelName: option.custom.modelName || option.custom.name,
        modelUrl: option.custom.url,
        disableThinking: Boolean(option.custom.disableThinking),
        source: config.source,
        target: config.target
      },
      signal
    )
    return { engineLabel: option.label, translated }
  }

  if (option.kind === 'custom-libretranslate' && option.custom) {
    const translated = await translateSelection(
      text,
      {
        engine: 'libretranslate',
        endpoint: option.custom.url,
        source: config.source,
        target: config.target
      },
      signal
    )
    return { engineLabel: option.label, translated }
  }

  if (option.kind === 'mymemory') {
    const translated = await translateSelection(
      text,
      {
        engine: 'mymemory',
        source: config.source,
        target: config.target
      },
      signal
    )
    return { engineLabel: option.label, translated }
  }

  const translated = await translateSelection(
    text,
    {
      engine: 'libretranslate',
      endpoint: config.endpoint,
      source: config.source,
      target: config.target
    },
    signal
  )
  return { engineLabel: option.label, translated }
}

// --- Global Singleton Manager Modal (workspace-independent, opened from status bar or any editor) ---

let modalBackdrop: HTMLDivElement | null = null
let modalOpen = false
let onCloseCallback: (() => void) | undefined

export function isGlossPopManagerOpen(): boolean {
  return modalOpen
}

function makeInputStyle(el: HTMLElement): void {
  el.className = 'rounded border border-border bg-background text-foreground'
  el.style.display = 'block'
  el.style.width = '100%'
  el.style.marginTop = '4px'
  el.style.padding = '7px 10px'
  el.style.fontSize = '13px'
  el.style.lineHeight = '1.4'
}

function makeButtonStyle(btn: HTMLButtonElement, primary = false): void {
  btn.className = primary
    ? 'rounded-md border border-border bg-primary text-primary-foreground'
    : 'rounded-md border border-border bg-background text-foreground'
  btn.style.padding = '5px 12px'
  btn.style.fontSize = '12px'
  btn.style.fontWeight = primary ? '500' : '400'
  btn.style.cursor = 'pointer'
  btn.style.lineHeight = '1.4'
}

function makeField(caption: string, control: HTMLElement): HTMLLabelElement {
  const label = document.createElement('label')
  label.style.display = 'block'
  label.style.fontSize = '12px'
  label.append(caption, control)
  return label
}

export function closeGlossPopManagerModal(): void {
  if (!modalBackdrop || !modalOpen) return
  modalOpen = false
  modalBackdrop.hidden = true
  modalBackdrop.style.display = 'none'
  const cb = onCloseCallback
  onCloseCallback = undefined
  cb?.()
}

export function openGlossPopManagerModal(onClose?: () => void): void {
  onCloseCallback = onClose
  if (!modalBackdrop) {
    modalBackdrop = document.createElement('div')
    modalBackdrop.style.position = 'fixed'
    modalBackdrop.style.inset = '0'
    modalBackdrop.style.zIndex = '10050'
    modalBackdrop.style.background = 'rgba(0, 0, 0, 0.48)'
    modalBackdrop.style.alignItems = 'center'
    modalBackdrop.style.justifyContent = 'center'
    modalBackdrop.style.padding = '16px'
    modalBackdrop.style.fontFamily = uiFontFamily
    modalBackdrop.addEventListener('click', () => closeGlossPopManagerModal())
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && modalOpen && !event.isComposing) {
          event.preventDefault()
          event.stopPropagation()
          closeGlossPopManagerModal()
        }
      },
      true
    )
    document.body.append(modalBackdrop)
  }

  const dialog = document.createElement('section')
  dialog.className = 'rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl'
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-label', 'Gloss Pop 设置')
  dialog.style.width = 'min(540px, calc(100vw - 32px))'
  dialog.style.maxHeight = 'calc(100vh - 32px)'
  dialog.style.overflow = 'auto'
  dialog.style.padding = '18px 20px'
  dialog.style.display = 'flex'
  dialog.style.flexDirection = 'column'
  dialog.style.gap = '14px'
  dialog.style.lineHeight = '1.6'
  dialog.addEventListener('click', (event) => event.stopPropagation())
  dialog.addEventListener('mousedown', (event) => event.stopPropagation())

  // Header
  const header = document.createElement('div')
  header.style.display = 'flex'
  header.style.alignItems = 'center'
  header.style.gap = '10px'

  const icon = document.createElement('img')
  icon.src = iconUrl
  icon.alt = ''
  icon.width = 24
  icon.height = 24
  icon.style.borderRadius = '6px'

  const titleWrap = document.createElement('div')
  const title = document.createElement('h2')
  title.textContent = 'Gloss Pop · 翻译引擎与配置'
  title.style.margin = '0'
  title.style.fontSize = '15px'
  title.style.fontWeight = '600'
  const subtitle = document.createElement('div')
  subtitle.className = 'text-muted-foreground'
  subtitle.style.fontSize = '12px'
  subtitle.textContent = '全局生效（与工作区无关）· 快捷键 Ctrl+Alt+F 默认使用当前选中引擎'
  titleWrap.append(title, subtitle)

  const closeBtn = document.createElement('button')
  closeBtn.type = 'button'
  closeBtn.setAttribute('aria-label', '关闭设置')
  closeBtn.textContent = '×'
  closeBtn.style.marginLeft = 'auto'
  closeBtn.style.background = 'transparent'
  closeBtn.style.border = '0'
  closeBtn.style.color = 'inherit'
  closeBtn.style.fontSize = '22px'
  closeBtn.style.lineHeight = '1'
  closeBtn.style.cursor = 'pointer'
  closeBtn.style.padding = '2px 6px'
  closeBtn.addEventListener('click', () => closeGlossPopManagerModal())
  header.append(icon, titleWrap, closeBtn)

  // Section 1: Active Engine Quick Switcher
  const switchSection = document.createElement('div')
  switchSection.className = 'rounded-lg border border-border'
  switchSection.style.padding = '12px'
  const switchTitle = document.createElement('div')
  switchTitle.style.fontSize = '12px'
  switchTitle.style.fontWeight = '600'
  switchTitle.style.marginBottom = '8px'
  switchTitle.textContent = '当前选中引擎（点击即时切换）'
  const enginePills = document.createElement('div')
  enginePills.style.display = 'flex'
  enginePills.style.flexWrap = 'wrap'
  enginePills.style.gap = '6px'
  switchSection.append(switchTitle, enginePills)

  // Section 2: Custom Engines List + Add/Edit Engine Form
  const customSection = document.createElement('fieldset')
  customSection.className = 'rounded-lg border border-border'
  customSection.style.padding = '12px'
  customSection.style.margin = '0'
  customSection.style.display = 'flex'
  customSection.style.flexDirection = 'column'
  customSection.style.gap = '10px'

  const customLegend = document.createElement('legend')
  customLegend.textContent = '自定义翻译引擎 / 大模型配置'
  customLegend.style.fontSize = '12px'
  customLegend.style.fontWeight = '600'
  customLegend.style.padding = '0 6px'

  const customList = document.createElement('div')
  customList.style.display = 'flex'
  customList.style.flexDirection = 'column'
  customList.style.gap = '6px'

  const addToggleBtn = document.createElement('button')
  addToggleBtn.type = 'button'
  addToggleBtn.textContent = '+ 新增翻译引擎'
  makeButtonStyle(addToggleBtn, false)
  addToggleBtn.style.alignSelf = 'flex-start'

  const engineForm = document.createElement('form')
  engineForm.hidden = true
  engineForm.className = 'rounded-md border border-border bg-background/40'
  engineForm.style.padding = '12px'
  engineForm.style.display = 'none'
  engineForm.style.flexDirection = 'column'
  engineForm.style.gap = '8px'

  let editingEngineId: string | null = null

  const newEngineType = document.createElement('select')
  newEngineType.setAttribute('aria-label', '新引擎类型')
  newEngineType.add(new Option('OpenAI 兼容大模型（DeepSeek / OpenAI / Qwen 等）', 'openai'))
  newEngineType.add(new Option('自定义 LibreTranslate 服务', 'libretranslate'))

  const newEngineName = document.createElement('input')
  newEngineName.setAttribute('aria-label', '引擎显示名称')
  newEngineName.placeholder = '例如 DeepSeek / GPT-4o-mini / 自建翻译'

  const newEngineModel = document.createElement('input')
  newEngineModel.setAttribute('aria-label', '模型名称')
  newEngineModel.placeholder = '例如 deepseek-chat / gpt-4o-mini / qwen-plus'

  const newEngineUrl = document.createElement('input')
  newEngineUrl.setAttribute('aria-label', '接口 URL')
  newEngineUrl.placeholder = '例如 https://api.deepseek.com/v1'

  const newEngineKey = document.createElement('input')
  newEngineKey.type = 'password'
  newEngineKey.autocomplete = 'off'
  newEngineKey.setAttribute('aria-label', 'API Key')
  newEngineKey.placeholder = '本地/局域网模型可留空，填写后加密保存'

  const newDisableThinking = document.createElement('input')
  newDisableThinking.type = 'checkbox'
  newDisableThinking.style.width = '15px'
  newDisableThinking.style.height = '15px'
  const newThinkingField = document.createElement('label')
  newThinkingField.style.display = 'flex'
  newThinkingField.style.alignItems = 'center'
  newThinkingField.style.gap = '8px'
  newThinkingField.style.fontSize = '12px'
  newThinkingField.style.cursor = 'pointer'
  newThinkingField.append(
    newDisableThinking,
    document.createTextNode('关闭思考模式（发送 enable_thinking: false，适用于 Qwen3 等本地模型）')
  )

  for (const input of [newEngineType, newEngineName, newEngineModel, newEngineUrl, newEngineKey]) {
    makeInputStyle(input)
  }

  const newModelField = makeField('模型 ID（Model Name）', newEngineModel)
  const newKeyField = makeField('API Key（可选）', newEngineKey)

  const engineFormFooter = document.createElement('div')
  engineFormFooter.style.display = 'flex'
  engineFormFooter.style.alignItems = 'center'
  engineFormFooter.style.gap = '8px'
  engineFormFooter.style.marginTop = '4px'

  const saveEngineBtn = document.createElement('button')
  saveEngineBtn.type = 'submit'
  saveEngineBtn.textContent = '保存引擎并设为默认'
  makeButtonStyle(saveEngineBtn, true)

  const cancelEngineBtn = document.createElement('button')
  cancelEngineBtn.type = 'button'
  cancelEngineBtn.textContent = '取消'
  makeButtonStyle(cancelEngineBtn, false)

  const engineFormMsg = document.createElement('span')
  engineFormMsg.setAttribute('role', 'status')
  engineFormMsg.style.fontSize = '12px'
  const modelTools = createModelTools({
    read: () => ({
      url: newEngineUrl.value.trim(),
      modelName: newEngineModel.value.trim(),
      key: newEngineKey.value,
      engineId: editingEngineId ?? undefined,
      disableThinking: newDisableThinking.checked
    }),
    request: (input) => getModelSecrets()?.inspectModel(input) ??
      Promise.reject(new Error(t('当前 Orca 构建未提供加密存储。'))),
    model: newEngineModel,
    status: engineFormMsg
  })
  for (const input of [newEngineUrl, newEngineKey]) {
    input.addEventListener('input', modelTools.reset)
  }

  engineFormFooter.append(saveEngineBtn, cancelEngineBtn, engineFormMsg)
  engineForm.append(
    makeField('引擎类型', newEngineType),
    makeField('引擎显示名称', newEngineName),
    newModelField,
    makeField('服务 URL', newEngineUrl),
    newKeyField,
    newThinkingField,
    modelTools.root,
    engineFormFooter
  )

  function syncNewEngineTypeFields(): void {
    const isOpenAI = newEngineType.value === 'openai'
    modelTools.setVisible(isOpenAI)
    newModelField.hidden = !isOpenAI
    newModelField.style.display = isOpenAI ? 'block' : 'none'
    newKeyField.hidden = !isOpenAI
    newKeyField.style.display = isOpenAI ? 'block' : 'none'
    newThinkingField.hidden = !isOpenAI
    newThinkingField.style.display = isOpenAI ? 'flex' : 'none'
    newEngineUrl.placeholder = t(isOpenAI
      ? '例如 https://api.openai.com/v1 或 http://127.0.0.1:8000/v1'
      : '例如 http://127.0.0.1:5000')
  }
  newEngineType.addEventListener('change', syncNewEngineTypeFields)

  async function showEngineForm(existing?: CustomEngine): Promise<void> {
    modelTools.reset()
    editingEngineId = existing?.id ?? null
    engineFormMsg.textContent = ''
    newEngineType.value = existing?.type ?? 'openai'
    newEngineName.value = existing?.name ?? ''
    newEngineModel.value = existing?.modelName ?? ''
    newEngineUrl.value = existing?.url ?? ''
    newEngineKey.value = ''
    newEngineKey.placeholder = t('本地/局域网模型可留空，填写后加密保存')
    newDisableThinking.checked = Boolean(existing?.disableThinking)
    syncNewEngineTypeFields()
    engineForm.hidden = false
    engineForm.style.display = 'flex'
    newEngineName.focus()
    if (existing?.type === 'openai' && existing.url) {
      const hasKey = await getModelSecrets()?.hasModelKey(existing.url, existing.id).catch(() => false)
      if (hasKey) {
        newEngineKey.placeholder = t('已加密保存，留空继续使用')
      }
    }
  }

  function hideEngineForm(): void {
    modelTools.reset()
    editingEngineId = null
    engineForm.hidden = true
    engineForm.style.display = 'none'
    engineFormMsg.textContent = ''
  }

  addToggleBtn.addEventListener('click', () => void showEngineForm())
  cancelEngineBtn.addEventListener('click', hideEngineForm)

  engineForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (saveEngineBtn.disabled) return
    engineFormMsg.textContent = ''
    const type = newEngineType.value as CustomEngineType
    const name = newEngineName.value.trim()
    const modelName = newEngineModel.value.trim()
    const url = newEngineUrl.value.trim()
    const key = newEngineKey.value.trim()
    const disableThinking = newDisableThinking.checked

    if (!name) {
      engineFormMsg.textContent = t('请填写引擎显示名称。')
      return
    }
    if (type === 'openai') {
      try {
        if (!modelName) throw new Error()
        modelEndpoint(url)
      } catch {
        engineFormMsg.textContent = t('请填写有效的模型 ID 和 OpenAI 兼容 URL。')
        return
      }
    } else {
      try {
        translationEndpoint(url)
      } catch {
        engineFormMsg.textContent = t('请输入 HTTPS 地址或本机/局域网 HTTP 地址。')
        return
      }
    }

    const id = editingEngineId ?? `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    if (type === 'openai' && key) {
      const secrets = getModelSecrets()
      if (!secrets) {
        engineFormMsg.textContent = t('当前 Orca 构建未提供加密存储。')
        return
      }
      saveEngineBtn.disabled = true
      try {
        await secrets.saveModelKey(url, key, id)
      } catch (error) {
        engineFormMsg.textContent = t(error instanceof Error ? error.message : '无法保存 API Key。')
        return
      } finally {
        saveEngineBtn.disabled = false
      }
    }

    const config = readConfig()
    const entry: CustomEngine = {
      id,
      name,
      type,
      url,
      modelName: type === 'openai' ? modelName : undefined,
      disableThinking: type === 'openai' ? disableThinking : undefined
    }
    const idx = config.customEngines.findIndex((item) => item.id === id)
    if (idx >= 0) {
      config.customEngines[idx] = entry
    } else {
      config.customEngines.push(entry)
    }
    config.engine = id
    writeConfig(config)
    hideEngineForm()
    renderEngines()
  })

  customSection.append(customLegend, customList, addToggleBtn, engineForm)

  // Section 3: General Settings
  const generalForm = document.createElement('form')
  generalForm.className = 'rounded-lg border border-border'
  generalForm.style.padding = '12px'
  generalForm.style.display = 'flex'
  generalForm.style.flexDirection = 'column'
  generalForm.style.gap = '9px'

  const generalTitle = document.createElement('div')
  generalTitle.style.fontSize = '12px'
  generalTitle.style.fontWeight = '600'
  generalTitle.textContent = '通用设置'

  const endpointInput = document.createElement('input')
  endpointInput.setAttribute('aria-label', 'LibreTranslate 服务地址')
  endpointInput.placeholder = defaultEndpoint
  const sourceInput = document.createElement('select')
  sourceInput.setAttribute('aria-label', '源语言')
  const targetInput = document.createElement('select')
  targetInput.setAttribute('aria-label', '目标语言')
  const shortcutInput = document.createElement('input')
  const uiLanguage = createLanguageSelect()
  shortcutInput.setAttribute('aria-label', '翻译快捷键')
  shortcutInput.placeholder = defaultShortcut
  for (const el of [endpointInput, sourceInput, targetInput, shortcutInput, uiLanguage]) {
    makeInputStyle(el)
  }

  const langGrid = document.createElement('div')
  langGrid.style.display = 'grid'
  langGrid.style.gridTemplateColumns = '1fr 1fr'
  langGrid.style.gap = '10px'
  langGrid.append(makeField('源语言', sourceInput), makeField('目标语言', targetInput))

  const autoCheck = document.createElement('input')
  autoCheck.type = 'checkbox'
  autoCheck.style.width = '15px'
  autoCheck.style.height = '15px'
  const autoLabel = document.createElement('label')
  autoLabel.style.display = 'flex'
  autoLabel.style.alignItems = 'center'
  autoLabel.style.gap = '8px'
  autoLabel.style.fontSize = '13px'
  autoLabel.style.cursor = 'pointer'
  autoLabel.append(autoCheck, document.createTextNode('划词后自动翻译（关闭时显示快捷翻译条）'))

  const generalFooter = document.createElement('div')
  generalFooter.style.display = 'flex'
  generalFooter.style.alignItems = 'center'
  generalFooter.style.gap = '8px'
  const saveGeneralBtn = document.createElement('button')
  saveGeneralBtn.type = 'submit'
  saveGeneralBtn.textContent = '保存'
  makeButtonStyle(saveGeneralBtn, true)
  const generalStatus = document.createElement('span')
  generalStatus.setAttribute('role', 'status')
  generalStatus.style.fontSize = '12px'
  generalFooter.append(saveGeneralBtn, generalStatus)

  generalForm.append(
    generalTitle,
    makeField('界面语言', uiLanguage),
    makeField('内置 LibreTranslate 服务地址', endpointInput),
    langGrid,
    makeField('默认翻译快捷键', shortcutInput),
    autoLabel,
    generalFooter
  )

  function syncGeneralFields(): void {
    const config = readConfig()
    endpointInput.value = config.endpoint
    selectLanguage(sourceInput, config.source, 'en')
    selectLanguage(targetInput, config.target, 'zh')
    shortcutInput.value = readShortcut()
    autoCheck.checked = config.autoTranslateOnSelect
    updateSubtitle()
  }

  function updateSubtitle(): void {
    subtitle.textContent = `${t('全局生效（与工作区无关）· 快捷键')} ${readShortcut()} ${t('默认使用当前选中引擎')}`
  }

  generalForm.addEventListener('submit', (event) => {
    event.preventDefault()
    generalStatus.textContent = ''
    const chord = normalizeChord(shortcutInput.value)
    if (!chord) {
      generalStatus.textContent = t('快捷键格式无效，例如 Ctrl+Alt+F。')
      return
    }
    const endpoint = endpointInput.value.trim() || defaultEndpoint
    try {
      translationEndpoint(endpoint)
    } catch {
      generalStatus.textContent = t('请输入 HTTPS 地址或本机 HTTP 地址。')
      return
    }
    const config = readConfig()
    config.endpoint = endpoint
    config.source = sourceInput.value.trim() || 'en'
    config.target = targetInput.value.trim() || 'zh'
    config.autoTranslateOnSelect = autoCheck.checked
    writeShortcut(chord)
    writeConfig(config)
    syncGeneralFields()
    generalStatus.textContent = t('已保存。')
  })

  // Section 4: Quick Test Translation (works even with no file or workspace open!)
  const testSection = document.createElement('div')
  testSection.className = 'rounded-lg border border-border'
  testSection.style.padding = '12px'
  testSection.style.display = 'flex'
  testSection.style.flexDirection = 'column'
  testSection.style.gap = '8px'

  const testTitle = document.createElement('div')
  testTitle.style.fontSize = '12px'
  testTitle.style.fontWeight = '600'
  testTitle.textContent = '快速测试当前引擎'

  const testInput = document.createElement('textarea')
  testInput.rows = 2
  testInput.value = 'We propose a robust method that improves translation readability.'
  makeInputStyle(testInput)
  testInput.style.resize = 'vertical'

  const testActions = document.createElement('div')
  testActions.style.display = 'flex'
  testActions.style.alignItems = 'center'
  testActions.style.gap = '8px'
  const testRunBtn = document.createElement('button')
  testRunBtn.type = 'button'
  testRunBtn.textContent = '使用当前引擎试翻'
  makeButtonStyle(testRunBtn, false)
  testActions.append(testRunBtn)

  const testOutput = document.createElement('div')
  testOutput.className = 'rounded border border-border bg-background text-foreground'
  testOutput.style.padding = '8px 10px'
  testOutput.style.fontSize = '14px'
  testOutput.style.lineHeight = '1.9'
  testOutput.style.letterSpacing = '0.02em'
  testOutput.style.whiteSpace = 'pre-wrap'
  testOutput.style.minHeight = '42px'
  testOutput.textContent = '点击「使用当前引擎试翻」验证连接与译文效果。'

  testRunBtn.addEventListener('click', async () => {
    const text = testInput.value.trim()
    if (!text) return
    testRunBtn.disabled = true
    testOutput.textContent = t('正在翻译…')
    try {
      const { translated } = await translateWithEngine(text)
      testOutput.textContent = translated
    } catch (error) {
      testOutput.textContent = t(error instanceof Error ? error.message : '翻译失败。')
    } finally {
      testRunBtn.disabled = false
    }
  })

  testSection.append(testTitle, testInput, testActions, testOutput)

  function renderEngines(): void {
    const config = readConfig()
    const options = listEngineOptions(config)

    enginePills.replaceChildren()
    for (const option of options) {
      const active = config.engine === option.id
      const pill = document.createElement('button')
      pill.type = 'button'
      pill.textContent = active ? `✓ ${option.label}` : option.label
      makeButtonStyle(pill, active)
      pill.addEventListener('click', () => {
        const next = readConfig()
        next.engine = option.id
        writeConfig(next)
        renderEngines()
      })
      enginePills.append(pill)
    }

    customList.replaceChildren()
    if (!config.customEngines.length) {
      const empty = document.createElement('div')
      empty.className = 'text-muted-foreground'
      empty.style.fontSize = '12px'
      empty.textContent = t('尚未添加自定义引擎。点击下方「+ 新增翻译引擎」可添加大模型或自托管翻译服务。')
      customList.append(empty)
    } else {
      for (const item of config.customEngines) {
        const row = document.createElement('div')
        row.className = 'rounded-md border border-border bg-background/50'
        row.style.display = 'flex'
        row.style.alignItems = 'center'
        row.style.gap = '8px'
        row.style.padding = '8px 10px'

        const info = document.createElement('div')
        info.style.flex = '1'
        info.style.minWidth = '0'
        const nameLine = document.createElement('div')
        nameLine.style.fontSize = '13px'
        nameLine.style.fontWeight = '600'
        nameLine.textContent = item.name + (config.engine === item.id ? t('（当前默认）') : '')
        const metaLine = document.createElement('div')
        metaLine.className = 'text-muted-foreground'
        metaLine.style.fontSize = '11px'
        metaLine.style.overflow = 'hidden'
        metaLine.style.textOverflow = 'ellipsis'
        metaLine.style.whiteSpace = 'nowrap'
        metaLine.textContent =
          item.type === 'openai'
            ? `OpenAI 兼容 · ${item.modelName || ''} · ${item.url}`
            : `LibreTranslate · ${item.url}`
        info.append(nameLine, metaLine)

        const editBtn = document.createElement('button')
        editBtn.type = 'button'
        editBtn.textContent = t('编辑')
        makeButtonStyle(editBtn, false)
        editBtn.addEventListener('click', () => void showEngineForm(item))

        const delBtn = document.createElement('button')
        delBtn.type = 'button'
        delBtn.textContent = t('删除')
        makeButtonStyle(delBtn, false)
        delBtn.addEventListener('click', async () => {
          const next = readConfig()
          next.customEngines = next.customEngines.filter((entry) => entry.id !== item.id)
          if (next.engine === item.id) {
            next.engine = 'libretranslate'
          }
          await getModelSecrets()?.deleteModelKey?.(item.id).catch(() => {})
          writeConfig(next)
          renderEngines()
        })

        row.append(info, editBtn, delBtn)
        customList.append(row)
      }
    }
  }

  dialog.append(header, switchSection, customSection, generalForm, testSection)
  const localizeDialog = bindMarkup(dialog)
  localizeDialog()
  syncGeneralFields()
  renderEngines()
  modalBackdrop.replaceChildren(dialog)
  uiLanguage.onchange = () => {
    localStorage.setItem(uiLanguageKey, uiLanguage.value)
    setUiLanguage(uiLanguage.value)
    localizeDialog()
    updateSubtitle()
    selectLanguage(sourceInput, sourceInput.value, 'en')
    selectLanguage(targetInput, targetInput.value, 'zh')
    syncNewEngineTypeFields()
    renderEngines()
    window.dispatchEvent(new Event(settingsChangedEvent))
  }
  modalOpen = true
  modalBackdrop.hidden = false
  modalBackdrop.style.display = 'flex'
}
