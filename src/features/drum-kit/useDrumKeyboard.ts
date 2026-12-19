import { useEffect } from 'react'
import type { DrumId } from './audio'

const keyboardMap: Readonly<Record<string, DrumId>> = {
  KeyW: 'kick',
  KeyA: 'snare',
  KeyS: 'hihat',
  KeyD: 'openhat',
  KeyJ: 'tom',
  KeyK: 'crash',
  KeyL: 'ride',
}

function isEditing(event: KeyboardEvent): boolean {
  return event.composedPath().some(
    (target) =>
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') ||
        target.isContentEditable),
  )
}

export function useDrumKeyboard(
  onTrigger: (id: DrumId) => void,
) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        isEditing(event)
      ) {
        return
      }

      const id = keyboardMap[event.code]

      if (!id) {
        return
      }

      event.preventDefault()
      onTrigger(id)
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onTrigger])
}