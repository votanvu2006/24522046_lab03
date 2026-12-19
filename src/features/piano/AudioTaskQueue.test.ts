import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import {
  AudioTaskQueue,
  isPlaybackAbort,
  type PlaybackSpeed,
  type RecordedNote,
} from './AudioTaskQueue'

function createHandlers() {
  return {
    noteOn: vi.fn(),
    noteOff: vi.fn(),
    stopAll: vi.fn(),
  }
}

function note(
  midi: number,
  deltaMs: number,
  durationMs: number,
): RecordedNote {
  return {
    midi,
    freqHz: 440 * 2 ** ((midi - 69) / 12),
    deltaMs,
    durationMs,
  }
}

describe('AudioTaskQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts chord notes together without waiting for note-off', async () => {
    const queue = new AudioTaskQueue()
    const handlers = createHandlers()

    const playback = queue.play(
      [
        note(60, 0, 500),
        note(64, 0, 500),
        note(67, 0, 500),
      ],
      1,
      handlers,
    )

    await vi.advanceTimersByTimeAsync(0)

    expect(
      handlers.noteOn.mock.calls.map(([midi]) => midi),
    ).toEqual([60, 64, 67])

    expect(handlers.noteOff).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(500)
    await playback

    expect(
      handlers.noteOff.mock.calls.map(([midi]) => midi),
    ).toEqual([60, 64, 67])

    expect(handlers.stopAll).toHaveBeenCalledOnce()
  })

  it.each([
    [0.5, 200, 800],
    [1, 100, 400],
    [2, 50, 200],
  ] as const)(
    'scales onset and duration at speed %s',
    async (
      speed: PlaybackSpeed,
      onset: number,
      duration: number,
    ) => {
      const queue = new AudioTaskQueue()
      const handlers = createHandlers()

      const playback = queue.play(
        [note(69, 100, 400)],
        speed,
        handlers,
      )

      await vi.advanceTimersByTimeAsync(onset - 1)
      expect(handlers.noteOn).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      expect(handlers.noteOn).toHaveBeenCalledWith(69, 440)

      await vi.advanceTimersByTimeAsync(duration - 1)
      expect(handlers.noteOff).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      await playback

      expect(handlers.noteOff).toHaveBeenCalledWith(69)
    },
  )

  it('releases a note before retriggering it at the same time', async () => {
    const queue = new AudioTaskQueue()
    const events: string[] = []

    const playback = queue.play(
      [note(60, 0, 100), note(60, 100, 100)],
      1,
      {
        noteOn: (midi) => events.push(`on:${midi}`),
        noteOff: (midi) => events.push(`off:${midi}`),
        stopAll: () => events.push('stop'),
      },
    )

    await vi.advanceTimersByTimeAsync(200)
    await playback

    expect(events).toEqual([
      'on:60',
      'off:60',
      'on:60',
      'off:60',
      'stop',
    ])
  })

  it('cancels pending notes immediately on stop', async () => {
    const queue = new AudioTaskQueue()
    const handlers = createHandlers()

    // Attach the rejection handler before cancellation.
    const result = queue
      .play([note(60, 1000, 500)], 1, handlers)
      .catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(100)
    queue.stop()

    expect(isPlaybackAbort(await result)).toBe(true)
    expect(handlers.stopAll).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)

    await vi.advanceTimersByTimeAsync(5000)

    expect(handlers.noteOn).not.toHaveBeenCalled()
  })

  it('does not let an old cancelled replay stop a new replay', async () => {
    const queue = new AudioTaskQueue()
    const oldHandlers = createHandlers()
    const newHandlers = createHandlers()

    const oldResult = queue
      .play([note(60, 1000, 100)], 1, oldHandlers)
      .catch((error: unknown) => error)

    const newPlayback = queue.play(
      [note(64, 0, 100)],
      1,
      newHandlers,
    )

    await vi.advanceTimersByTimeAsync(0)

    expect(isPlaybackAbort(await oldResult)).toBe(true)
    expect(oldHandlers.stopAll).toHaveBeenCalledOnce()
    expect(newHandlers.noteOn).toHaveBeenCalledOnce()
    expect(newHandlers.stopAll).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(100)
    await newPlayback

    expect(newHandlers.stopAll).toHaveBeenCalledOnce()
  })
})