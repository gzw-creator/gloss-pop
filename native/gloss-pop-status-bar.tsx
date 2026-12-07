import React, { useEffect, useState } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  getEngineLabel,
  glossPopIconUrl,
  openGlossPopManagerModal,
  readConfig,
  readShortcut,
  settingsChangedEvent
} from '../editor/monaco/gloss-pop-store'

export function GlossPopStatusSegment(): React.JSX.Element {
  const [engineLabel, setEngineLabel] = useState(() => getEngineLabel(readConfig().engine))
  const [shortcut, setShortcut] = useState(() => readShortcut())

  useEffect(() => {
    const sync = () => {
      const config = readConfig()
      setEngineLabel(getEngineLabel(config.engine, config))
      setShortcut(readShortcut())
    }
    sync()
    window.addEventListener(settingsChangedEvent, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(settingsChangedEvent, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const tooltip = `Gloss Pop · 当前引擎：${engineLabel}（点击切换或新增引擎，快捷键 ${shortcut}）`

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-gloss-pop-status-bar=""
          aria-label={`Gloss Pop，当前引擎 ${engineLabel}`}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-0.5 text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
          onClick={() => openGlossPopManagerModal()}
        >
          <img
            src={glossPopIconUrl}
            alt=""
            className="size-3.5 rounded-[3px] object-cover"
            draggable={false}
          />
          <span className="text-[11px] font-medium">Gloss Pop · {engineLabel}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}
