const translations = {
  '界面语言': 'Interface language',
  'Gloss Pop 设置': 'Gloss Pop settings',
  'Gloss Pop · 翻译引擎与配置': 'Gloss Pop · Translation engines and settings',
  'Gloss Pop · 翻译引擎与设置': 'Gloss Pop · Translation engines and settings',
  'Gloss Pop · 翻译与引擎配置': 'Gloss Pop · Translation and engine settings',
  '全局生效（与工作区无关）· 快捷键': 'Applies to all workspaces · Shortcut',
  '默认使用当前选中引擎': 'uses the selected engine',
  '当前选中引擎（点击即时切换）': 'Active engine (click to switch)',
  '自定义翻译引擎 / 大模型配置': 'Custom translation engines and models',
  '自定义翻译引擎 / 大模型': 'Custom translation engines and models',
  '新增自定义引擎 / 大模型': 'Add a custom engine or model',
  '+ 新增翻译引擎': '+ Add translation engine',
  '引擎类型': 'Engine type',
  '新引擎类型': 'New engine type',
  'OpenAI 兼容大模型（DeepSeek / OpenAI / Qwen 等）': 'OpenAI-compatible model (DeepSeek, OpenAI, Qwen, etc.)',
  'OpenAI 兼容大模型': 'OpenAI-compatible model',
  '自定义 LibreTranslate 服务': 'Custom LibreTranslate server',
  '自定义 LibreTranslate': 'Custom LibreTranslate',
  '引擎显示名称': 'Engine display name',
  '模型名称': 'Model name',
  '模型 ID': 'Model ID',
  '模型 ID（Model Name）': 'Model ID',
  '接口 URL': 'API URL',
  '服务 URL': 'Server URL',
  '例如 DeepSeek / GPT-4o-mini / 自建翻译': 'e.g. DeepSeek / GPT-4o-mini / Self-hosted',
  '例如 DeepSeek / GPT-4o-mini': 'e.g. DeepSeek / GPT-4o-mini',
  '例如 deepseek-chat / gpt-4o-mini': 'e.g. deepseek-chat / gpt-4o-mini',
  '例如 deepseek-chat / gpt-4o-mini / qwen-plus': 'e.g. deepseek-chat / gpt-4o-mini / qwen-plus',
  '例如 https://api.deepseek.com/v1': 'e.g. https://api.deepseek.com/v1',
  '例如 https://api.openai.com/v1': 'e.g. https://api.openai.com/v1',
  '例如 https://api.openai.com/v1 或 http://127.0.0.1:8000/v1': 'e.g. https://api.openai.com/v1 or http://127.0.0.1:8000/v1',
  '例如 http://127.0.0.1:5000': 'e.g. http://127.0.0.1:5000',
  'API Key（可选）': 'API key (optional)',
  'API Key（本地/局域网模型可留空）': 'API key (optional for local models)',
  '本地/局域网模型可留空，填写后加密保存': 'Optional for local models. Saved encrypted.',
  '已加密保存，留空继续使用': 'Encrypted key saved. Leave blank to keep it.',
  '关闭思考模式（enable_thinking: false）': 'Disable thinking (enable_thinking: false)',
  '关闭思考模式（enable_thinking: false，适用于 Qwen3 等模型）': 'Disable thinking (enable_thinking: false, for models such as Qwen3)',
  '关闭思考模式（发送 enable_thinking: false，适用于 Qwen3 等本地模型）': 'Disable thinking (sends enable_thinking: false, for models such as Qwen3)',
  '测试连接': 'Test connection',
  '获取模型': 'Fetch models',
  '从服务端选择模型': 'Select a model from the server',
  '正在请求…': 'Connecting…',
  '连接成功，模型已响应。': 'Connected. The model responded.',
  '已获取模型列表。': 'Model list loaded.',
  '服务未列出任何模型，可手动填写模型 ID。': 'No models were listed. Enter the model ID manually.',
  '保存引擎并设为默认': 'Save engine and set as default',
  '添加并设为默认': 'Add and set as default',
  '已添加并设为默认引擎。': 'Engine added and set as default.',
  '添加引擎失败。': 'Could not add the engine.',
  '通用设置': 'General settings',
  'LibreTranslate 服务地址': 'LibreTranslate server URL',
  '内置 LibreTranslate 服务地址': 'Built-in LibreTranslate server URL',
  '源语言': 'Source language',
  '目标语言': 'Target language',
  '快捷键': 'Shortcut',
  '翻译快捷键': 'Translation shortcut',
  '默认翻译快捷键': 'Default translation shortcut',
  '划词后自动翻译（关闭时显示快捷翻译条）': 'Translate on selection (show the toolbar when off)',
  '划词后自动翻译': 'Translate on selection',
  '保存': 'Save',
  '已保存。': 'Saved.',
  '取消': 'Cancel',
  '关闭': 'Close',
  '关闭设置': 'Close settings',
  '快速测试当前引擎': 'Quick test of the active engine',
  '使用当前引擎试翻': 'Test with active engine',
  '使用当前引擎翻译': 'Translate with active engine',
  '点击「使用当前引擎试翻」验证连接与译文效果。': 'Test the active engine to check its connection and translation.',
  '输入文本测试当前选中的翻译引擎…': 'Enter text to test the active translation engine…',
  '复制译文': 'Copy translation',
  '已复制': 'Copied',
  '复制失败': 'Copy failed',
  '编辑': 'Edit',
  '删除': 'Delete',
  '（当前默认）': '(default)',
  '尚未添加自定义引擎。点击下方「+ 新增翻译引擎」可添加大模型或自托管翻译服务。': 'Add a model or self-hosted service using Add translation engine.',
  '尚未添加自定义引擎。点击右上角「+ 新增翻译引擎」可配置多个大模型或自托管服务。': 'Add a model or self-hosted service using Add translation engine.',
  '翻译选区': 'Translate selection',
  '引擎与设置': 'Engines and settings',
  '文件内容': 'File contents',
  '划词快捷栏': 'Selection toolbar',
  'Gloss Pop 划词工具栏': 'Gloss Pop selection toolbar',
  '翻译': 'Translate',
  '翻译选中文本': 'Translate selected text',
  '选择翻译引擎': 'Choose a translation engine',
  '翻译菜单': 'Translation menu',
  '翻译预览': 'Translation preview',
  '设置': 'Settings',
  '打开 Gloss Pop 设置': 'Open Gloss Pop settings',
  '引擎 ▾': 'Engines ▾',
  '换引擎：': 'Switch engine:',
  '配置新引擎 / 设置…': 'Add engine / Settings…',
  'Gloss Pop · 译文': 'Gloss Pop · Translation',
  '关闭翻译': 'Close translation',
  '关闭译文': 'Close translation',
  '正在翻译…': 'Translating…',
  '翻译失败。': 'Translation failed.',
  '请先在文本中划选需要翻译的内容。': 'Select text to translate first.',
  '请选择要翻译的文字。': 'Select text to translate.',
  '请填写引擎显示名称。': 'Enter a display name.',
  '请填写有效的模型 ID 和 OpenAI 兼容 URL。': 'Enter a valid model ID and OpenAI-compatible URL.',
  '请输入 HTTPS 地址或本机/局域网 HTTP 地址。': 'Enter an HTTPS URL or a local/private HTTP URL.',
  '请输入 HTTPS 服务地址，或本机/局域网 HTTP 地址。': 'Enter an HTTPS URL or a local/private HTTP URL.',
  '请输入 HTTPS 地址或本机 HTTP 地址。': 'Enter an HTTPS URL or a local HTTP URL.',
  '请输入 HTTPS 服务地址，或本机 HTTP 地址。': 'Enter an HTTPS URL or a local HTTP URL.',
  '当前 Orca 构建未提供加密存储。': 'This Orca build does not provide encrypted storage.',
  '无法保存 API Key。': 'Could not save the API key.',
  '无法读取加密保存的 API Key。': 'Could not read the encrypted API key.',
  '操作系统加密存储当前不可用，API Key 未保存。': 'OS encryption is unavailable. The API key was not saved.',
  '未找到指定翻译引擎。': 'The translation engine was not found.',
  '未找到选中的翻译引擎，请重新选择。': 'The selected engine was not found. Select an engine again.',
  '请填写模型 ID。': 'Enter a model ID.',
  '不支持的引擎类型。': 'Unsupported engine type.',
  '保存翻译引擎失败。': 'Could not save the translation engine.',
  'API Key 格式无效。': 'Invalid API key format.',
  '请先填写模型名称。': 'Enter a model ID first.',
  '连接测试超时。': 'Connection test timed out.',
  '无法连接模型服务，请检查 URL 和网络。': 'Could not reach the model server. Check the URL and network.',
  '鉴权失败，请检查 API Key。': 'Authentication failed. Check the API key.',
  '服务未返回兼容的模型列表。': 'The server did not return a compatible model list.',
  '模型未返回有效响应。': 'The model did not return a valid response.',
  '快捷键格式无效，例如 Ctrl+Alt+F。': 'Invalid shortcut. Use a combination such as Ctrl+Alt+F.',
  '请输入类似 Ctrl+Alt+F 的组合键。': 'Enter a combination such as Ctrl+Alt+F.',
  '快捷键格式无效，已使用默认键。': 'Invalid shortcut. Using the default.',
  '保存失败。': 'Save failed.',
  '保存设置失败。': 'Could not save settings.',
  '翻译服务未返回译文。': 'The service returned no translation.',
  '翻译服务未返回有效译文，请检查语言代码。': 'The service returned no valid translation. Check the language codes.',
  'MyMemory 每次最多接受 500 个 UTF-8 字节，请缩短选区。': 'MyMemory accepts up to 500 UTF-8 bytes per request. Shorten the selection.',
  '请将选区缩短至 2,000 字符以内。': 'Shorten the selection to 2,000 characters.',
  '请在设置中填写模型名称和接口 URL。': 'Enter a model ID and API URL in settings.',
  '翻译请求超时。': 'Translation request timed out.',
  '无法连接翻译服务，请检查引擎地址和连接。': 'Could not connect to the translation server. Check its address and network.',
  '翻译服务额度已用完或限流，请稍后再试或切换引擎。': 'The service quota or rate limit was reached. Try again later or switch engines.',
  '大模型鉴权失败，请检查 API Key 与模型访问权限。': 'Model authentication failed. Check the API key and model access.',
  'MyMemory 免费额度已用完，请稍后再试或切换引擎。': 'The MyMemory free quota was reached. Try again later or switch engines.',
  '无法连接 Gloss Pop worker，请检查插件权限与状态。': 'Could not connect to the Gloss Pop worker. Check plugin permissions and status.',
  '无法启动翻译服务，请检查 Gloss Pop 插件状态。': 'Could not start translation. Check the Gloss Pop plugin status.',
  '无法读取 Gloss Pop 配置，请确认已批准 settings/secrets/storage 权限。': 'Could not read settings. Check the plugin permissions.',
  'Orca 未接受本次编辑。': 'Orca rejected this edit.',
  '无法连接 Orca 编辑器或读取插件设置。': 'Could not connect to the editor or read plugin settings.',
  '英语': 'English',
  '简体中文': 'Simplified Chinese',
  '繁体中文': 'Traditional Chinese',
  '日语': 'Japanese',
  '韩语': 'Korean',
  '法语': 'French',
  '德语': 'German',
  '西班牙语': 'Spanish',
  '葡萄牙语': 'Portuguese',
  '意大利语': 'Italian',
  '俄语': 'Russian',
  '阿拉伯语': 'Arabic',
  '印地语': 'Hindi',
  '越南语': 'Vietnamese',
  '印度尼西亚语': 'Indonesian',
  '泰语': 'Thai',
  '土耳其语': 'Turkish',
  '荷兰语': 'Dutch',
  '波兰语': 'Polish',
  '乌克兰语': 'Ukrainian',
  '已保存的语言': 'Saved language',
  '使用': 'Use',
  'OpenAI 兼容': 'OpenAI-compatible'
}

export const languageChanged = 'gloss-pop-language-changed'
export const uiLanguageKey = 'gloss-pop.ui-language'
let language = 'zh'
try { if (localStorage.getItem(uiLanguageKey) === 'en') language = 'en' } catch {}

export function currentLanguage() { return language }

export function setUiLanguage(value) {
  const next = value === 'en' ? 'en' : 'zh'
  if (next === language) return
  language = next
  window.dispatchEvent(new Event(languageChanged))
}

export function t(message) {
  return language === 'en' && Object.hasOwn(translations, message) ? translations[message] : message
}

export function bindMarkup(root) {
  const bindings = []
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (nodes.nextNode()) {
    const node = nodes.currentNode
    const text = node.textContent
    const key = text.trim()
    if (Object.hasOwn(translations, key)) bindings.push(() => {
      node.textContent = text.replace(key, t(key))
    })
  }
  const elements = [...root.querySelectorAll('[aria-label], [placeholder], [title]')]
  if (root instanceof Element) elements.unshift(root)
  for (const element of elements) {
    for (const attr of ['aria-label', 'placeholder', 'title']) {
      const key = element.getAttribute(attr)
      if (Object.hasOwn(translations, key)) bindings.push(() => element.setAttribute(attr, t(key)))
    }
  }
  return () => bindings.forEach(apply => apply())
}

export function createLanguageSelect() {
  const select = document.createElement('select')
  select.add(new Option('中文', 'zh'))
  select.add(new Option('English', 'en'))
  select.value = language
  return select
}

export function installPluginLanguage(settings) {
  const apply = bindMarkup(document.body)
  const mount = document.querySelector('[data-ui-language]')
  const caption = document.createElement('span')
  const select = createLanguageSelect()
  mount.append(caption, select)
  const refresh = () => {
    apply()
    caption.textContent = t('界面语言')
    select.setAttribute('aria-label', caption.textContent)
    select.value = language
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN'
  }
  window.addEventListener(languageChanged, refresh)
  select.onchange = async () => {
    select.disabled = true
    try {
      await settings.set('uiLanguage', select.value)
      setUiLanguage(select.value)
      refresh()
    } catch {
      select.value = language
      caption.textContent = t('保存设置失败。')
    } finally {
      select.disabled = false
    }
  }
  refresh()
}
