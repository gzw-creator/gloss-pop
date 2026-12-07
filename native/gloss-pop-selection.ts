import { editor, type IPosition, type ISelection } from 'monaco-editor'
import { bindMarkup, languageChanged, t } from './i18n.js'
import {
  getEngineLabel,
  getModelSecrets,
  glossPopIconUrl,
  isGlossPopManagerOpen,
  keyChord,
  listEngineOptions,
  openGlossPopManagerModal,
  readConfig,
  readShortcut,
  settingsChangedEvent,
  translateWithEngine,
  uiFontFamily,
  type EngineOption
} from './gloss-pop-store'

type SelectionSnapshot = {
  text: string
  endPosition: IPosition
}

function stopWidgetMousePropagation(element: HTMLElement): void {
  for (const type of ['mousedown', 'pointerdown', 'click', 'dblclick', 'contextmenu']) {
    element.addEventListener(type, (event) => {
      event.stopPropagation()
    })
  }
}

function createActionButton(text: string, ariaLabel?: string): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = text
  if (ariaLabel) button.setAttribute('aria-label', ariaLabel)
  button.style.cursor = 'pointer'
  button.style.fontSize = '12px'
  button.style.lineHeight = '1.4'
  button.style.padding = '3px 8px'
  button.style.borderRadius = '6px'
  button.style.border = '1px solid transparent'
  button.style.background = 'transparent'
  button.style.color = 'inherit'
  button.addEventListener('mousedown', (event) => {
    event.preventDefault()
    event.stopPropagation()
  })
  return button
}

export function attachGlossPop(source: editor.IStandaloneCodeEditor): () => void {
  const container = source.getDomNode()
  if (!container) {
    return () => {}
  }

  let quickAnchor: editor.IContentWidgetPosition | null = null
  let panelAnchor: editor.IContentWidgetPosition | null = null
  let request: AbortController | undefined
  let activeModelRequestId: string | undefined
  let activeSnapshot: SelectionSnapshot | undefined
  let currentTranslationText = ''
  let pointerDownInEditor = false
  let selectionTimer: number | undefined
  let copyResetTimer: number | undefined
  let requestSeq = 0

  // --- Selection Quick Bar ---
  const quickBar = document.createElement('div')
  quickBar.className = 'rounded-lg border border-border bg-popover text-popover-foreground shadow-md'
  quickBar.setAttribute('role', 'toolbar')
  quickBar.setAttribute('aria-label', 'Gloss Pop 划词工具栏')
  quickBar.style.display = 'inline-flex'
  quickBar.style.alignItems = 'center'
  quickBar.style.gap = '4px'
  quickBar.style.padding = '4px 6px'
  quickBar.style.fontFamily = uiFontFamily
  quickBar.style.whiteSpace = 'nowrap'
  quickBar.style.position = 'relative'
  quickBar.style.zIndex = '35'
  stopWidgetMousePropagation(quickBar)

  const quickIcon = document.createElement('img')
  quickIcon.src = glossPopIconUrl
  quickIcon.alt = ''
  quickIcon.width = 16
  quickIcon.height = 16
  quickIcon.style.borderRadius = '4px'

  const quickTranslateBtn = createActionButton('翻译', '翻译选中文本')
  quickTranslateBtn.style.display = 'inline-flex'
  quickTranslateBtn.style.alignItems = 'center'
  quickTranslateBtn.style.gap = '5px'
  quickTranslateBtn.style.fontWeight = '500'
  quickTranslateBtn.textContent = ''
  quickTranslateBtn.append(quickIcon, document.createTextNode('翻译'))

  const quickEngineToggle = createActionButton('引擎 ▾', '选择翻译引擎')
  quickEngineToggle.style.borderColor = 'rgba(127, 127, 127, 0.25)'

  const quickEngineMenu = document.createElement('div')
  quickEngineMenu.className = 'rounded-lg border border-border bg-popover text-popover-foreground shadow-lg'
  quickEngineMenu.setAttribute('role', 'menu')
  quickEngineMenu.hidden = true
  quickEngineMenu.style.position = 'absolute'
  quickEngineMenu.style.top = 'calc(100% + 4px)'
  quickEngineMenu.style.left = '0'
  quickEngineMenu.style.minWidth = '180px'
  quickEngineMenu.style.padding = '4px'
  quickEngineMenu.style.display = 'none'
  quickEngineMenu.style.flexDirection = 'column'
  quickEngineMenu.style.gap = '2px'
  quickEngineMenu.style.zIndex = '45'

  const quickSettingsBtn = createActionButton('设置', '打开 Gloss Pop 设置')
  quickSettingsBtn.style.opacity = '0.85'

  quickBar.append(quickTranslateBtn, quickEngineToggle, quickSettingsBtn, quickEngineMenu)

  const quickWidget: editor.IContentWidget = {
    allowEditorOverflow: true,
    suppressMouseDown: false,
    getId: () => 'gloss-pop.quick-bar',
    getDomNode: () => quickBar,
    getPosition: () => quickAnchor
  }

  function hideQuickMenu(): void {
    quickEngineMenu.hidden = true
    quickEngineMenu.style.display = 'none'
  }

  function hideQuickBar(): void {
    window.clearTimeout(selectionTimer)
    selectionTimer = undefined
    hideQuickMenu()
    if (quickAnchor) {
      quickAnchor = null
      source.removeContentWidget(quickWidget)
    }
  }

  // --- Translation Result Card ---
  const panel = document.createElement('section')
  panel.className = 'rounded-lg border border-border bg-popover text-popover-foreground shadow-lg'
  panel.tabIndex = -1
  panel.setAttribute('aria-label', 'Gloss Pop')
  panel.style.width = 'min(420px, calc(100vw - 24px))'
  panel.style.maxHeight = 'calc(100vh - 32px)'
  panel.style.overflow = 'auto'
  panel.style.padding = '14px 16px'
  panel.style.whiteSpace = 'normal'
  panel.style.fontFamily = uiFontFamily
  panel.style.zIndex = '40'
  stopWidgetMousePropagation(panel)

  const title = document.createElement('div')
  title.style.display = 'flex'
  title.style.alignItems = 'center'
  title.style.gap = '8px'
  title.style.marginBottom = '10px'
  title.style.fontSize = '12px'

  const icon = document.createElement('img')
  icon.src = glossPopIconUrl
  icon.alt = ''
  icon.width = 18
  icon.height = 18
  icon.style.borderRadius = '4px'

  const label = document.createElement('span')
  label.textContent = 'Gloss Pop · 译文'
  label.style.fontWeight = '600'

  const copyButton = createActionButton('复制译文', '复制译文')
  copyButton.style.marginLeft = 'auto'
  copyButton.style.borderColor = 'rgba(127, 127, 127, 0.28)'
  copyButton.disabled = true
  copyButton.style.opacity = '0.5'

  const configure = createActionButton('设置', '打开 Gloss Pop 设置')
  configure.style.textDecoration = 'underline'

  const closeButton = createActionButton('×', '关闭译文')
  closeButton.style.fontSize = '16px'
  closeButton.style.padding = '0 6px'

  title.append(icon, label, copyButton, configure, closeButton)

  const original = document.createElement('div')
  original.className = 'text-muted-foreground'
  original.style.fontSize = '12px'
  original.style.lineHeight = '1.65'
  original.style.padding = '6px 9px'
  original.style.marginBottom = '10px'
  original.style.borderRadius = '6px'
  original.style.background = 'rgba(127, 127, 127, 0.08)'
  original.style.maxHeight = '5.5em'
  original.style.overflow = 'auto'
  original.style.whiteSpace = 'pre-wrap'
  original.style.wordBreak = 'break-word'

  const translation = document.createElement('div')
  translation.setAttribute('role', 'status')
  translation.style.fontSize = '14px'
  translation.style.lineHeight = '1.9'
  translation.style.letterSpacing = '0.02em'
  translation.style.whiteSpace = 'pre-wrap'
  translation.style.wordBreak = 'break-word'
  translation.style.padding = '2px 0'

  const cardEngineBar = document.createElement('div')
  cardEngineBar.style.display = 'flex'
  cardEngineBar.style.flexWrap = 'wrap'
  cardEngineBar.style.alignItems = 'center'
  cardEngineBar.style.gap = '6px'
  cardEngineBar.style.marginTop = '12px'
  cardEngineBar.style.paddingTop = '8px'
  cardEngineBar.style.borderTop = '1px solid rgba(127, 127, 127, 0.2)'
  cardEngineBar.style.fontSize = '12px'

  panel.append(title, original, translation, cardEngineBar)

  const widget: editor.IContentWidget = {
    allowEditorOverflow: true,
    suppressMouseDown: false,
    getId: () => 'gloss-pop.selection',
    getDomNode: () => panel,
    getPosition: () => panelAnchor
  }

  function cancelPendingRequest(): void {
    request?.abort()
    request = undefined
    if (activeModelRequestId) {
      const id = activeModelRequestId
      activeModelRequestId = undefined
      void getModelSecrets()?.cancelModel?.(id).catch(() => {})
    }
  }

  const closePanel = () => {
    cancelPendingRequest()
    activeSnapshot = undefined
    currentTranslationText = ''
    copyButton.disabled = true
    copyButton.style.opacity = '0.5'
    if (panelAnchor) {
      panelAnchor = null
      source.removeContentWidget(widget)
    }
  }

  function openManager(): void {
    hideQuickBar()
    openGlossPopManagerModal(() => source.focus())
  }

  configure.addEventListener('click', openManager)
  quickSettingsBtn.addEventListener('click', openManager)

  copyButton.addEventListener('click', async () => {
    if (!currentTranslationText) return
    try {
      await navigator.clipboard.writeText(currentTranslationText)
      copyButton.textContent = t('已复制')
      window.clearTimeout(copyResetTimer)
      copyResetTimer = window.setTimeout(() => {
        copyButton.textContent = t('复制译文')
      }, 1500)
    } catch {
      copyButton.textContent = t('复制失败')
    }
  })

  closeButton.addEventListener('click', () => {
    closePanel()
    source.focus()
  })

  function readSelectionSnapshot(): SelectionSnapshot | undefined {
    const selections = source.getSelections()
    const model = source.getModel()
    const selection: ISelection | undefined = selections?.[0]
    if (!model || selections?.length !== 1 || !selection) {
      return undefined
    }
    const isEmpty =
      selection.selectionStartLineNumber === selection.positionLineNumber &&
      selection.selectionStartColumn === selection.positionColumn
    if (isEmpty) {
      return undefined
    }
    const text = model.getValueInRange(selection)
    if (!text.trim()) {
      return undefined
    }
    const endLine = Math.max(selection.selectionStartLineNumber, selection.positionLineNumber)
    const endColumn =
      selection.selectionStartLineNumber === selection.positionLineNumber
        ? Math.max(selection.selectionStartColumn, selection.positionColumn)
        : selection.positionLineNumber >= selection.selectionStartLineNumber
          ? selection.positionColumn
          : selection.selectionStartColumn
    return {
      text,
      endPosition: { lineNumber: endLine, column: endColumn }
    }
  }

  let availableOptions: EngineOption[] = listEngineOptions()

  function renderCardEngineBar(activeId: string): void {
    cardEngineBar.replaceChildren()
    const caption = document.createElement('span')
    caption.className = 'text-muted-foreground'
    caption.textContent = t('换引擎：')
    cardEngineBar.append(caption)
    for (const option of availableOptions) {
      const btn = createActionButton(option.label)
      btn.style.borderColor =
        option.id === activeId ? 'currentColor' : 'rgba(127, 127, 127, 0.28)'
      btn.style.fontWeight = option.id === activeId ? '600' : '400'
      btn.addEventListener('click', () => {
        if (activeSnapshot) {
          showTranslation(option.id, false, activeSnapshot)
        }
      })
      cardEngineBar.append(btn)
    }
  }

  function renderQuickEngineMenu(): void {
    quickEngineMenu.replaceChildren()
    for (const option of availableOptions) {
      const item = createActionButton(`使用 ${option.label}`)
      item.setAttribute('role', 'menuitem')
      item.style.textAlign = 'left'
      item.style.width = '100%'
      item.style.padding = '5px 8px'
      item.addEventListener('click', () => {
        hideQuickMenu()
        showTranslation(option.id)
      })
      quickEngineMenu.append(item)
    }
    const sep = document.createElement('div')
    sep.style.height = '1px'
    sep.style.margin = '3px 0'
    sep.style.background = 'rgba(127, 127, 127, 0.2)'
    const cfgItem = createActionButton('配置新引擎 / 设置…')
    cfgItem.setAttribute('role', 'menuitem')
    cfgItem.style.textAlign = 'left'
    cfgItem.style.width = '100%'
    cfgItem.style.padding = '5px 8px'
    cfgItem.addEventListener('click', () => {
      hideQuickMenu()
      openManager()
    })
    quickEngineMenu.append(sep, cfgItem)
  }

  quickTranslateBtn.addEventListener('click', () => {
    showTranslation()
  })

  quickEngineToggle.addEventListener('click', () => {
    const nextOpen = quickEngineMenu.hidden
    if (nextOpen) {
      renderQuickEngineMenu()
      quickEngineMenu.hidden = false
      quickEngineMenu.style.display = 'flex'
    } else {
      hideQuickMenu()
    }
  })

  function showTranslation(
    chosenEngineId?: string,
    repeat = false,
    snapshotOverride?: SelectionSnapshot
  ): boolean {
    const snapshot = snapshotOverride ?? readSelectionSnapshot()
    if (!snapshot) {
      return false
    }
    if (repeat) {
      return true
    }
    hideQuickBar()
    const config = readConfig()
    const effectiveEngineId = chosenEngineId || config.engine || 'libretranslate'
    closePanel()
    activeSnapshot = snapshot
    label.textContent = `Gloss Pop · ${getEngineLabel(effectiveEngineId, config)}`
    original.textContent = snapshot.text
    translation.textContent = t('正在翻译…')
    copyButton.textContent = t('复制译文')
    copyButton.disabled = true
    copyButton.style.opacity = '0.5'
    renderCardEngineBar(effectiveEngineId)
    panelAnchor = {
      position: snapshot.endPosition,
      preference: [editor.ContentWidgetPositionPreference.BELOW, editor.ContentWidgetPositionPreference.ABOVE]
    }
    source.addContentWidget(widget)
    const pending = new AbortController()
    request = pending
    const currentId = `req-${++requestSeq}`
    const targetOption = listEngineOptions(config).find((o) => o.id === effectiveEngineId)
    if (targetOption?.kind === 'custom-openai') {
      activeModelRequestId = currentId
    }
    const show = (message: string, isSuccess: boolean) => {
      if (request !== pending) {
        return
      }
      request = undefined
      if (activeModelRequestId === currentId) {
        activeModelRequestId = undefined
      }
      translation.textContent = message
      currentTranslationText = isSuccess ? message : ''
      copyButton.disabled = !isSuccess
      copyButton.style.opacity = isSuccess ? '1' : '0.5'
      source.layoutContentWidget(widget)
    }
    void translateWithEngine(snapshot.text, effectiveEngineId, pending.signal, currentId).then(
      ({ translated }) => show(translated, true),
      (error: unknown) => {
        show(t(error instanceof Error ? error.message : '翻译失败。'), false)
      }
    )
    return true
  }

  function scheduleSelectionAction(): void {
    window.clearTimeout(selectionTimer)
    selectionTimer = undefined
    if (isGlossPopManagerOpen() || pointerDownInEditor) {
      return
    }
    const snapshot = readSelectionSnapshot()
    if (!snapshot) {
      hideQuickBar()
      return
    }
    if (panelAnchor) {
      return
    }
    const config = readConfig()
    selectionTimer = window.setTimeout(() => {
      selectionTimer = undefined
      if (isGlossPopManagerOpen() || pointerDownInEditor || panelAnchor) return
      const liveSnapshot = readSelectionSnapshot()
      if (!liveSnapshot) {
        hideQuickBar()
        return
      }
      if (config.autoTranslateOnSelect) {
        showTranslation(undefined, false, liveSnapshot)
        return
      }
      hideQuickMenu()
      quickAnchor = {
        position: liveSnapshot.endPosition,
        preference: [editor.ContentWidgetPositionPreference.BELOW, editor.ContentWidgetPositionPreference.ABOVE]
      }
      source.addContentWidget(quickWidget)
      source.layoutContentWidget(quickWidget)
    }, config.autoTranslateOnSelect ? 240 : 120)
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.isComposing || event.getModifierState('AltGraph')) {
      return
    }
    if (isGlossPopManagerOpen()) {
      return
    }
    if (event.key === 'Escape' && (panelAnchor || quickAnchor)) {
      event.preventDefault()
      event.stopPropagation()
      closePanel()
      hideQuickBar()
      source.focus()
      return
    }
    if (!source.hasTextFocus() || event.defaultPrevented || keyChord(event) !== readShortcut()) {
      return
    }
    if (showTranslation(undefined, event.repeat)) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  let menuActions: { dispose(): void }[] = []
  let menuTranslation: number | undefined
  let menuGeneration = 0
  async function refreshMenu() {
    const generation = ++menuGeneration
    const config = readConfig()
    const readyOptions: EngineOption[] = listEngineOptions(config)
    if (generation !== menuGeneration) return
    availableOptions = readyOptions
    for (const action of menuActions) action.dispose()
    const translateActions = readyOptions.map((option, index) =>
      source.addAction({
        id: `gloss-pop.translate.${option.id}`,
        label: `${t('翻译选区')} · ${option.label}`,
        precondition: 'editorHasSelection',
        contextMenuGroupId: 'navigation',
        contextMenuOrder: 50 + index,
        run: () => {
          const snapshot = readSelectionSnapshot()
          window.clearTimeout(menuTranslation)
          menuTranslation = window.setTimeout(() => {
            source.focus()
            showTranslation(option.id, false, snapshot)
          }, 0)
        }
      })
    )
    const settingsAction = source.addAction({
      id: 'gloss-pop.open-settings',
      label: t('Gloss Pop · 翻译与引擎配置'),
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 50 + readyOptions.length,
      run: () => {
        openManager()
      }
    })
    menuActions = [...translateActions, settingsAction]
    if (panelAnchor) {
      renderCardEngineBar(config.engine)
    }
  }

  const onEditorPointerDown = (event: PointerEvent) => {
    const target = event.target as Node | null
    if (target && (panel.contains(target) || quickBar.contains(target))) {
      return
    }
    if (event.button === 0) {
      pointerDownInEditor = true
      hideQuickBar()
    }
  }
  const onDocumentPointerEnd = () => {
    if (!pointerDownInEditor) return
    pointerDownInEditor = false
    scheduleSelectionAction()
  }
  const onEditorContextMenu = (event: MouseEvent) => {
    const target = event.target as Node | null
    if (target && (panel.contains(target) || quickBar.contains(target))) {
      return
    }
    hideQuickBar()
  }
  const onDocumentPointerDown = (event: PointerEvent) => {
    if (isGlossPopManagerOpen()) return
    const target = event.target as Node | null
    if (target && (panel.contains(target) || quickBar.contains(target))) {
      return
    }
    if (panelAnchor) closePanel()
    if (quickAnchor) hideQuickBar()
  }

  const updateQuickMarkup = bindMarkup(quickBar)
  const updatePanelMarkup = bindMarkup(panel)
  const updateLanguage = () => {
    updateQuickMarkup()
    updatePanelMarkup()
    void refreshMenu()
  }
  updateLanguage()
  window.addEventListener(languageChanged, updateLanguage)
  window.addEventListener(settingsChangedEvent, refreshMenu)
  container.addEventListener('keydown', onKeyDown, true)
  container.addEventListener('pointerdown', onEditorPointerDown, true)
  container.addEventListener('contextmenu', onEditorContextMenu, true)
  panel.addEventListener('keydown', onKeyDown)
  document.addEventListener('pointerup', onDocumentPointerEnd, true)
  document.addEventListener('pointercancel', onDocumentPointerEnd, true)
  document.addEventListener('dragend', onDocumentPointerEnd, true)
  document.addEventListener('pointerdown', onDocumentPointerDown, true)

  const listeners = [
    source.onDidChangeCursorSelection(() => {
      if (isGlossPopManagerOpen()) return
      closePanel()
      scheduleSelectionAction()
    }),
    source.onDidChangeModel(() => {
      closePanel()
      hideQuickBar()
    }),
    source.onDidChangeModelContent(() => {
      closePanel()
      hideQuickBar()
    }),
    source.onDidScrollChange(() => {
      if (isGlossPopManagerOpen()) return
      closePanel()
      hideQuickBar()
    })
  ]

  return () => {
    menuGeneration++
    window.clearTimeout(menuTranslation)
    window.clearTimeout(selectionTimer)
    window.clearTimeout(copyResetTimer)
    window.removeEventListener(settingsChangedEvent, refreshMenu)
    window.removeEventListener(languageChanged, updateLanguage)
    for (const action of menuActions) action.dispose()
    container.removeEventListener('keydown', onKeyDown, true)
    container.removeEventListener('pointerdown', onEditorPointerDown, true)
    container.removeEventListener('contextmenu', onEditorContextMenu, true)
    panel.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('pointerup', onDocumentPointerEnd, true)
    document.removeEventListener('pointercancel', onDocumentPointerEnd, true)
    document.removeEventListener('dragend', onDocumentPointerEnd, true)
    document.removeEventListener('pointerdown', onDocumentPointerDown, true)
    for (const listener of listeners) {
      listener.dispose()
    }
    closePanel()
    hideQuickBar()
  }
}
