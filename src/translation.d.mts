export interface TranslationSettings {
  engine?: string
  endpoint?: string
  source?: string
  target?: string
  modelName?: string
  modelUrl?: string
  modelKey?: string
  disableThinking?: boolean
  autoTranslateOnSelect?: boolean
}
export const defaultEndpoint: string
export function translationEndpoint(value?: string): URL
export function modelEndpoint(value: string): URL
export interface ModelProbe {
  operation: 'models' | 'test'
  url: string
  modelName: string
  key?: string
  engineId?: string
  disableThinking?: boolean
}
export function inspectModel(input: ModelProbe, signal?: AbortSignal): Promise<string[]>
export function translateSelection(text: string, settings: TranslationSettings, signal?: AbortSignal): Promise<string>
