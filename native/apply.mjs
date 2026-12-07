import { readFile, writeFile, copyFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const checkout = process.argv[2]
if (!checkout) throw new Error('Usage: node native/apply.mjs <Orca source checkout>')

const directory = resolve(checkout, 'src/renderer/src/components/editor/monaco')
const editorPath = join(directory, 'MonacoEditor.tsx')
const statusBarDir = resolve(checkout, 'src/renderer/src/components/status-bar')
const statusBarPath = join(statusBarDir, 'StatusBarSurface.tsx')
const ipcDirectory = resolve(checkout, 'src/main/ipc')
const appHandlersPath = join(ipcDirectory, 'app.ts')
const preloadPath = resolve(checkout, 'src/preload/index.ts')

const entry = await readFile(editorPath, 'utf8')
const statusBar = await readFile(statusBarPath, 'utf8')
const appHandlers = await readFile(appHandlersPath, 'utf8')
const preload = await readFile(preloadPath, 'utf8')

const appAnchor = 'export function registerAppHandlers(store: Store, options: RegisterAppHandlersOptions): void {'
const preloadAnchor = "    contextBridge.exposeInMainWorld('api', api)"
if (!appHandlers.includes(appAnchor) || !preload.includes(preloadAnchor)) {
  throw new Error('Unsupported Orca IPC structure. Expected Orca 1.4.290.')
}
const hook = "import { attachGlossPop } from './gloss-pop-selection'"
const anchor = '  const handleMount = useMonacoEditorMount({'
const statusBarImport = "import { GlossPopStatusSegment } from './GlossPopStatusSegment'"
const statusBarAnchor = '<PluginStatusBarItems />'

if (!entry.includes(anchor) || !entry.includes('const [mountedEditor, setMountedEditor]')) {
  throw new Error('Unsupported MonacoEditor.tsx. Expected the Orca 1.4.290 editor structure.')
}
if (!statusBar.includes(statusBarAnchor)) {
  throw new Error('Unsupported StatusBarSurface.tsx. Expected the Orca 1.4.290 status bar structure.')
}

await copyFile(new URL('./gloss-pop-store.ts', import.meta.url), join(directory, 'gloss-pop-store.ts'))
await copyFile(new URL('../src/languages.js', import.meta.url), join(directory, 'languages.js'))
await copyFile(new URL('../src/languages.d.ts', import.meta.url), join(directory, 'languages.d.ts'))
for (const name of ['i18n.js', 'i18n.d.ts', 'model-tools.js', 'model-tools.d.ts']) {
  await copyFile(new URL(`../src/${name}`, import.meta.url), join(directory, name))
}
await copyFile(new URL('./gloss-pop-selection.ts', import.meta.url), join(directory, 'gloss-pop-selection.ts'))
await copyFile(new URL('../assets/gloss-pop.png', import.meta.url), join(directory, 'gloss-pop-icon.png'))
await copyFile(new URL('../src/translation.mjs', import.meta.url), join(directory, 'gloss-pop-translation.mjs'))
await copyFile(new URL('../src/translation.d.mts', import.meta.url), join(directory, 'gloss-pop-translation.d.mts'))
await copyFile(new URL('./gloss-pop-status-bar.tsx', import.meta.url), join(statusBarDir, 'GlossPopStatusSegment.tsx'))
await copyFile(new URL('./gloss-pop-secrets.ts', import.meta.url), join(ipcDirectory, 'gloss-pop-secrets.ts'))
await copyFile(new URL('../src/translation.mjs', import.meta.url), join(ipcDirectory, 'gloss-pop-translation.mjs'))
await copyFile(new URL('../src/translation.d.mts', import.meta.url), join(ipcDirectory, 'gloss-pop-translation.d.mts'))

if (!appHandlers.includes('registerGlossPopSecrets()')) {
  await writeFile(
    appHandlersPath,
    "import { registerGlossPopSecrets } from './gloss-pop-secrets'\n" +
      appHandlers.replace(appAnchor, appAnchor + '\n  registerGlossPopSecrets()')
  )
}

const bridgeBlock = `    contextBridge.exposeInMainWorld('glossPopSecrets', {
      inspectModel: (input: unknown) => ipcRenderer.invoke('gloss-pop:inspect-model', input),
      hasModelKey: (url: string, engineId?: string) => ipcRenderer.invoke('gloss-pop:model-key-status', url, engineId),
      saveModelKey: (url: string, key: string, engineId?: string) =>
        ipcRenderer.invoke('gloss-pop:save-model-key', url, key, engineId),
      deleteModelKey: (engineId: string) => ipcRenderer.invoke('gloss-pop:delete-model-key', engineId),
      cancelModel: (requestId?: string) => ipcRenderer.invoke('gloss-pop:cancel-model', requestId),
      translateModel: (
        text: string,
        name: string,
        url: string,
        source: string,
        target: string,
        requestId?: string,
        engineId?: string,
        disableThinking?: boolean
      ) =>
        ipcRenderer.invoke(
          'gloss-pop:translate-model',
          text,
          name,
          url,
          source,
          target,
          requestId,
          engineId,
          disableThinking
        )
    })`
if (!preload.includes("'glossPopSecrets'")) {
  await writeFile(preloadPath, preload.replace(preloadAnchor, preloadAnchor + '\n' + bridgeBlock))
} else if (!preload.includes("'gloss-pop:inspect-model'")) {
  const updatedPreload = preload.replace(
    /    contextBridge\.exposeInMainWorld\('glossPopSecrets', \{[\s\S]*?\r?\n    \}\)/,
    bridgeBlock
  )
  await writeFile(preloadPath, updatedPreload)
}

// Attach Gloss Pop to EVERY editable file opened in Monaco (no extension restriction).
const insertion = `  useEffect(() => {
    if (!mountedEditor || passiveMirror) {
      return
    }
    return attachGlossPop(mountedEditor)
  }, [mountedEditor, passiveMirror])

`
const newline = entry.includes('\r\n') ? '\r\n' : '\n'
if (!entry.includes(hook)) {
  const updated = entry.replace(anchor, insertion.replaceAll('\n', newline) + anchor)
  await writeFile(editorPath, hook + newline + updated)
} else if (entry.includes('test(filePath)')) {
  const updated = entry.replace(
    /  useEffect\(\(\) => \{\r?\n    if \(!mountedEditor[\s\S]*?return attachGlossPop\(mountedEditor\)\r?\n  \}, \[[^\]]+\]\)\r?\n\r?\n/,
    insertion.replaceAll('\n', newline)
  )
  await writeFile(editorPath, updated)
}

// Mount GlossPopStatusSegment in the bottom-right status bar (workspace-independent).
const sbNewline = statusBar.includes('\r\n') ? '\r\n' : '\n'
if (!statusBar.includes('<GlossPopStatusSegment />')) {
  const updatedSb =
    statusBarImport +
    sbNewline +
    statusBar.replace(statusBarAnchor, `<GlossPopStatusSegment />${sbNewline}              ${statusBarAnchor}`)
  await writeFile(statusBarPath, updatedSb)
}

console.log(`Gloss Pop applied to ${editorPath} and ${statusBarPath}`)
