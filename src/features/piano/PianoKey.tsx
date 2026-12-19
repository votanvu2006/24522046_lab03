import { memo, useRef } from 'react'
import type { PianoNote } from './notes'

type PianoKeyProps = {
  note: PianoNote
  isPressed: boolean
  onNoteOn: (midi: number) => void
  onNoteOff: (midi: number) => void
}

export const PianoKey = memo(function PianoKey({
  note,
  isPressed,
  onNoteOn,
  onNoteOff,
}: PianoKeyProps) {
  const held = useRef(false)

  function press() {
    if (held.current) {
      return
    }

    held.current = true
    onNoteOn(note.midi)
  }

  function release() {
    if (!held.current) {
      return
    }

    held.current = false
    onNoteOff(note.midi)
  }

  const left = note.isBlack
    ? note.whiteIndex * 44 - 14
    : note.whiteIndex * 44

  return (
    <button
      type="button"
      className={[
        'piano-key',
        note.isBlack ? 'piano-key-black' : 'piano-key-white',
        isPressed ? 'piano-key-pressed' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ left }}
      aria-label={`${note.name}, ${note.frequency.toFixed(2)} hertz`}
      aria-pressed={isPressed}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return
        }

        event.currentTarget.setPointerCapture(event.pointerId)
        press()
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()

          if (!event.repeat) {
            press()
          }
        }
      }}
      onKeyUp={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          release()
        }
      }}
      onBlur={release}
      onClick={(event) => {
        // Support activation synthesized by assistive technology.
        if (event.detail === 0 && !held.current) {
          onNoteOn(note.midi)
          onNoteOff(note.midi)
        }
      }}
    >
      <span>{note.name}</span>
    </button>
  )
})