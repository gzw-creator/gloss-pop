export type ModelToolInput = {
  operation: 'models' | 'test'
  url: string
  modelName: string
  key?: string
  engineId?: string
  disableThinking?: boolean
}

export function createModelTools(options: {
  read: () => Omit<ModelToolInput, 'operation'>
  request: (input: ModelToolInput) => Promise<{ models?: string[]; error?: string }>
  model: HTMLInputElement
  status: HTMLElement
}): {
  root: HTMLElement
  reset(): void
  setVisible(visible: boolean): void
  dispose(): void
}
