import { languageChanged, t } from './i18n.js'

export function createModelTools({ read, request, model, status }) {
  const root = document.createElement('div')
  root.style.display = 'flex'
  root.style.flexWrap = 'wrap'
  root.style.gap = '8px'
  const test = document.createElement('button')
  test.type = 'button'
  const fetchModels = document.createElement('button')
  fetchModels.type = 'button'
  const models = document.createElement('select')
  models.hidden = true
  const prompt = document.createElement('option')
  prompt.value = ''
  models.append(prompt)
  function localize() {
    test.textContent = t('测试连接')
    fetchModels.textContent = t('获取模型')
    prompt.textContent = t('从服务端选择模型')
    models.setAttribute('aria-label', prompt.textContent)
  }
  localize()
  const listener = () => {
    if (!root.isConnected) window.removeEventListener(languageChanged, listener)
    else localize()
  }
  window.addEventListener(languageChanged, listener)
  models.addEventListener('change', () => {
    if (models.value) model.value = models.value
  })
  let generation = 0
  function reset() {
    generation++
    models.replaceChildren(prompt)
    models.hidden = true
    test.disabled = fetchModels.disabled = false
    status.textContent = ''
  }
  async function run(operation) {
    const current = ++generation
    test.disabled = fetchModels.disabled = true
    status.textContent = t('正在请求…')
    try {
      const result = await request({ ...read(), operation })
      if (current !== generation) return
      if (result.error) throw new Error(result.error)
      if (operation === 'models') {
        const ids = result.models ?? []
        models.replaceChildren(prompt, ...ids.map(id => new Option(id, id)))
        models.value = ids.includes(model.value) ? model.value : ''
        models.hidden = !ids.length
        status.textContent = t(ids.length ? '已获取模型列表。' : '服务未列出任何模型，可手动填写模型 ID。')
      } else {
        status.textContent = t('连接成功，模型已响应。')
      }
    } catch (error) {
      if (current === generation) status.textContent = t(error instanceof Error ? error.message : '连接测试超时。')
    } finally {
      if (current === generation) test.disabled = fetchModels.disabled = false
    }
  }
  test.onclick = () => void run('test')
  fetchModels.onclick = () => void run('models')
  root.append(test, fetchModels, models)
  return {
    root,
    reset,
    setVisible(visible) { root.style.display = visible ? 'flex' : 'none' },
    dispose() { reset(); window.removeEventListener(languageChanged, listener) }
  }
}
