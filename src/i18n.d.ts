export const languageChanged: string
export const uiLanguageKey: string
export function currentLanguage(): 'en' | 'zh'
export function setUiLanguage(value: unknown): void
export function t(message: string): string
export function bindMarkup(root: ParentNode): () => void
export function createLanguageSelect(): HTMLSelectElement
