export type RecordedNote = {
  midi: number
  freqHz: number
  durationMs: number

  // Time from the previous note-on to this note-on.
  // The first note uses time from recording start.
  deltaMs: number
}

export type PlaybackSpeed = 0.5 | 1 | 2

export type PlaybackHandlers = {
  noteOn: (midi: number, freqHz: number) => void
  noteOff: (midi: number) => void
  stopAll: () => void
}

type PlaybackEvent = {
  atMs: number
  order: number
  kind: 'on' | 'off'
  note: RecordedNote
}

function abortError(): DOMException {
  return new DOMException('Playback cancelled.', 'AbortError')
}

export function isPlaybackAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function validateNote(note: RecordedNote): void {
  if (
    !Number.isInteger(note.midi) ||
    note.midi < 21 ||
    note.midi > 108
  ) {
    throw new Error('Recorded MIDI notes must be between 21 and 108.')
  }

  if (!Number.isFinite(note.freqHz) || note.freqHz <= 0) {
    throw new Error('Recorded frequency must be positive.')
  }

  if (
    !Number.isFinite(note.durationMs) ||
    note.durationMs <= 0
  ) {
    throw new Error('Recorded duration must be positive.')
  }

  if (
    !Number.isFinite(note.deltaMs) ||
    note.deltaMs < 0
  ) {
    throw new Error('Recorded delta must be non-negative.')
  }
}

function waitUntil(
  targetTime: number,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError())
      return
    }

    let timer: ReturnType<typeof setTimeout> | undefined

    function cleanup() {
      if (timer !== undefined) {
        clearTimeout(timer)
      }

      signal.removeEventListener('abort', handleAbort)
    }

    function handleAbort() {
      cleanup()
      reject(abortError())
    }

    function checkTime() {
      if (signal.aborted) {
        handleAbort()
        return
      }

      const remaining = targetTime - performance.now()

      if (remaining <= 0) {
        cleanup()
        resolve()
        return
      }

      timer = setTimeout(checkTime, remaining)
    }

    signal.addEventListener('abort', handleAbort, { once: true })
    checkTime()
  })
}

function buildEvents(
  notes: readonly RecordedNote[],
  speed: PlaybackSpeed,
): PlaybackEvent[] {
  const events: PlaybackEvent[] = []
  let onsetMs = 0

  notes.forEach((note, index) => {
    validateNote(note)

    onsetMs += note.deltaMs

    events.push({
      atMs: onsetMs / speed,
      order: index * 2,
      kind: 'on',
      note,
    })

    events.push({
      atMs: (onsetMs + note.durationMs) / speed,
      order: index * 2 + 1,
      kind: 'off',
      note,
    })
  })

  return events.sort((first, second) => {
    const timeDifference = first.atMs - second.atMs

    if (timeDifference !== 0) {
      return timeDifference
    }

    // Release an earlier note before retriggering at the same time.
    // Note-ons sharing a timestamp retain FIFO insertion order.
    if (first.kind !== second.kind) {
      return first.kind === 'off' ? -1 : 1
    }

    return first.order - second.order
  })
}

export class AudioTaskQueue {
  private controller: AbortController | null = null
  private handlers: PlaybackHandlers | null = null

  stop(): void {
    const controller = this.controller
    const handlers = this.handlers

    this.controller = null
    this.handlers = null

    controller?.abort()
    handlers?.stopAll()
  }

  async play(
    notes: readonly RecordedNote[],
    speed: PlaybackSpeed,
    handlers: PlaybackHandlers,
  ): Promise<void> {
    if (speed !== 0.5 && speed !== 1 && speed !== 2) {
      throw new Error('Playback speed must be 0.5, 1, or 2.')
    }

    // Snapshot the recording so later edits cannot change this replay.
    const snapshot = notes.map((note) => ({ ...note }))
    const events = buildEvents(snapshot, speed)

    this.stop()

    if (events.length === 0) {
      return
    }

    const controller = new AbortController()
    const { signal } = controller

    this.controller = controller
    this.handlers = handlers

    const startedAt = performance.now()

    // Reference counts prevent an old note-off from cutting off
    // another overlapping occurrence of the same MIDI note.
    const activeCounts = new Map<number, number>()

    try {
      for (const event of events) {
        await waitUntil(startedAt + event.atMs, signal)

        if (signal.aborted) {
          throw abortError()
        }

        const midi = event.note.midi
        const count = activeCounts.get(midi) ?? 0

        if (event.kind === 'on') {
          activeCounts.set(midi, count + 1)

          if (count === 0) {
            handlers.noteOn(midi, event.note.freqHz)
          }
        } else if (count <= 1) {
          activeCounts.delete(midi)
          handlers.noteOff(midi)
        } else {
          activeCounts.set(midi, count - 1)
        }
      }
    } finally {
      // An older cancelled replay must not stop a newer replay.
      if (this.controller === controller) {
        this.controller = null
        this.handlers = null
        handlers.stopAll()
      }
    }
  }
}