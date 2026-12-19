import { midiToFrequency } from './notes'

type Voice = {
  oscillator: OscillatorNode
  gain: GainNode
  startedAt: number
  released: boolean
}

const ATTACK = 0.015
const DECAY = 0.12
const PEAK_GAIN = 0.12
const SUSTAIN_GAIN = 0.075
const RELEASE = 0.04
const SILENCE = 0.0001

export class PolyphonicSynth {
  private context: AudioContext | null = null
  private master: GainNode | null = null

  private voices = new Map<number, Voice>()
  private soundingVoices = new Set<Voice>()

  private readonly maxVoices: number

  constructor(maxVoices = 8) {
    if (!Number.isInteger(maxVoices) || maxVoices < 1) {
      throw new Error('maxVoices must be a positive integer.')
    }

    this.maxVoices = maxVoices
  }

  private getContext(): AudioContext {
    if (!this.context) {
      const context = new AudioContext()
      const master = context.createGain()

      master.gain.value = 0.7
      master.connect(context.destination)

      this.context = context
      this.master = master
    }

    return this.context
  }

  async unlock(): Promise<void> {
    const context = this.getContext()

    if (context.state === 'suspended') {
      await context.resume()
    }

    if (context.state !== 'running') {
      throw new Error('Audio is unavailable. Try again.')
    }
  }

  noteOn(midi: number): number | null {
    const context = this.context

    if (!context || context.state !== 'running' || !this.master) {
      throw new Error('Unlock audio before playing.')
    }

    if (this.voices.has(midi)) {
      return null
    }

    let stolenMidi: number | null = null

    if (this.voices.size >= this.maxVoices) {
      const oldest = this.voices.keys().next()

      if (!oldest.done) {
        stolenMidi = oldest.value
        this.noteOff(stolenMidi)
      }
    }

    const now = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()

    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(
      midiToFrequency(midi),
      now,
    )

    gain.gain.setValueAtTime(SILENCE, now)
    gain.gain.exponentialRampToValueAtTime(
      PEAK_GAIN,
      now + ATTACK,
    )
    gain.gain.exponentialRampToValueAtTime(
      SUSTAIN_GAIN,
      now + ATTACK + DECAY,
    )

    oscillator.connect(gain)
    gain.connect(this.master)

    const voice: Voice = {
      oscillator,
      gain,
      startedAt: now,
      released: false,
    }

    oscillator.onended = () => {
      oscillator.disconnect()
      gain.disconnect()
      this.soundingVoices.delete(voice)
    }

    this.voices.set(midi, voice)
    this.soundingVoices.add(voice)

    oscillator.start(now)

    return stolenMidi
  }

  noteOff(midi: number): void {
    const voice = this.voices.get(midi)

    if (!voice) {
      return
    }

    this.voices.delete(midi)
    this.releaseVoice(voice)
  }

  private envelopeValue(voice: Voice, now: number): number {
    const elapsed = Math.max(0, now - voice.startedAt)

    if (elapsed < ATTACK) {
      return SILENCE * (PEAK_GAIN / SILENCE) ** (elapsed / ATTACK)
    }

    if (elapsed < ATTACK + DECAY) {
      const progress = (elapsed - ATTACK) / DECAY

      return PEAK_GAIN * (SUSTAIN_GAIN / PEAK_GAIN) ** progress
    }

    return SUSTAIN_GAIN
  }

  private releaseVoice(voice: Voice): void {
    const context = this.context

    if (!context || voice.released) {
      return
    }

    voice.released = true

    const now = context.currentTime
    const currentGain = this.envelopeValue(voice, now)

    voice.gain.gain.cancelScheduledValues(now)
    voice.gain.gain.setValueAtTime(
      Math.max(SILENCE, currentGain),
      now,
    )
    voice.gain.gain.exponentialRampToValueAtTime(
      SILENCE,
      now + RELEASE,
    )

    voice.oscillator.stop(now + RELEASE + 0.005)
  }

  stopAll(): void {
    this.voices.clear()

    for (const voice of this.soundingVoices) {
      this.releaseVoice(voice)
    }
  }

  async dispose(): Promise<void> {
    this.stopAll()

    const context = this.context

    this.context = null
    this.master = null

    if (context && context.state !== 'closed') {
      await context.close()
    }
  }
}