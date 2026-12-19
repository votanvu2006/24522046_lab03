import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { PolyphonicSynth } from './PolyphonicSynth'

function createAudioParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}

function createOscillator() {
  return {
    type: 'sine',
    frequency: createAudioParam(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    onended: null as (() => void) | null,
  }
}

function createGain() {
  return {
    gain: createAudioParam(),
    connect: vi.fn(),
    disconnect: vi.fn(),
  }
}

const oscillators: ReturnType<typeof createOscillator>[] = []
const gains: ReturnType<typeof createGain>[] = []

class MockAudioContext {
  currentTime = 0
  state = 'running'
  destination = {}

  createGain() {
    const gain = createGain()
    gains.push(gain)
    return gain
  }

  createOscillator() {
    const oscillator = createOscillator()
    oscillators.push(oscillator)
    return oscillator
  }

  async resume() {
    this.state = 'running'
  }

  close = vi.fn(async () => {
    this.state = 'closed'
  })
}

describe('PolyphonicSynth', () => {
  beforeEach(() => {
    oscillators.length = 0
    gains.length = 0
    vi.stubGlobal('AudioContext', MockAudioContext)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('requires audio unlock before playing', () => {
    const synth = new PolyphonicSynth()

    expect(() => synth.noteOn(60)).toThrow(
      'Unlock audio before playing.',
    )
  })

  it('plays eight notes without stealing a voice', async () => {
    const synth = new PolyphonicSynth(8)
    await synth.unlock()

    for (let midi = 60; midi < 68; midi += 1) {
      expect(synth.noteOn(midi)).toBeNull()
    }

    expect(oscillators).toHaveLength(8)

    for (const oscillator of oscillators) {
      expect(oscillator.start).toHaveBeenCalledOnce()
      expect(oscillator.stop).not.toHaveBeenCalled()
    }

    await synth.dispose()
  })

  it('steals the oldest voice on the ninth note', async () => {
    const synth = new PolyphonicSynth(8)
    await synth.unlock()

    for (let midi = 60; midi < 68; midi += 1) {
      synth.noteOn(midi)
    }

    expect(synth.noteOn(68)).toBe(60)
    expect(oscillators[0].stop).toHaveBeenCalledOnce()

    expect(synth.noteOn(69)).toBe(61)
    expect(oscillators[1].stop).toHaveBeenCalledOnce()

    await synth.dispose()
  })

  it('does not allocate a second voice for a held note', async () => {
    const synth = new PolyphonicSynth()
    await synth.unlock()

    synth.noteOn(60)
    synth.noteOn(60)

    expect(oscillators).toHaveLength(1)

    await synth.dispose()
  })

  it('reuses a released slot before stealing another note', async () => {
    const synth = new PolyphonicSynth(2)
    await synth.unlock()

    synth.noteOn(60)
    synth.noteOn(62)
    synth.noteOff(60)

    expect(synth.noteOn(64)).toBeNull()
    expect(oscillators[1].stop).not.toHaveBeenCalled()

    await synth.dispose()
  })

  it('ramps down before stopping a released voice', async () => {
    const synth = new PolyphonicSynth()
    await synth.unlock()

    synth.noteOn(60)
    synth.noteOff(60)

    // The first gain is master; the second belongs to the voice.
    const envelope = gains[1].gain

    expect(envelope.cancelScheduledValues).toHaveBeenCalledWith(0)
    expect(
      envelope.exponentialRampToValueAtTime,
    ).toHaveBeenLastCalledWith(0.0001, 0.04)

    expect(oscillators[0].stop.mock.calls[0][0]).toBeCloseTo(0.045)

    await synth.dispose()
  })

  it('stops every held voice and tolerates repeated stop calls', async () => {
    const synth = new PolyphonicSynth()
    await synth.unlock()

    synth.noteOn(60)
    synth.noteOn(64)
    synth.noteOn(67)

    synth.stopAll()
    synth.stopAll()

    for (const oscillator of oscillators) {
      expect(oscillator.stop).toHaveBeenCalledOnce()
    }

    await synth.dispose()
  })
})