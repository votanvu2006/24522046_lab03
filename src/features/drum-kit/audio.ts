export type DrumId =
  | 'kick'
  | 'snare'
  | 'hihat'
  | 'openhat'
  | 'tom'
  | 'crash'
  | 'ride'

let audioContext: AudioContext | undefined
let masterGain: GainNode | undefined
let analyser: AnalyserNode | undefined
let waveform: Uint8Array<ArrayBuffer> | undefined

function getAudioContext(): AudioContext {
  if (!audioContext) {
    const context = new AudioContext()
    const master = context.createGain()
    const meter = context.createAnalyser()

    master.gain.value = 0.55
    meter.fftSize = 2048

    master.connect(meter)
    meter.connect(context.destination)

    audioContext = context
    masterGain = master
    analyser = meter
    waveform = new Uint8Array(new ArrayBuffer(meter.fftSize))
  }

  return audioContext
}

function getOutput(): GainNode {
  if (!masterGain) {
    throw new Error('Audio output is unavailable.')
  }

  return masterGain
}

function playTone(
  context: AudioContext,
  frequency: number,
  endFrequency: number,
  duration: number,
  volume: number,
): void {
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.frequency.setValueAtTime(frequency, now)
  oscillator.frequency.exponentialRampToValueAtTime(
    endFrequency,
    now + duration,
  )

  gain.gain.setValueAtTime(volume, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  oscillator.connect(gain)
  gain.connect(getOutput())

  oscillator.onended = () => {
    oscillator.disconnect()
    gain.disconnect()
  }

  oscillator.start(now)
  oscillator.stop(now + duration)
}

function playNoise(
  context: AudioContext,
  duration: number,
  frequency: number,
  volume: number,
): void {
  const now = context.currentTime
  const buffer = context.createBuffer(
    1,
    Math.ceil(context.sampleRate * duration),
    context.sampleRate,
  )

  const samples = buffer.getChannelData(0)

  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.random() * 2 - 1
  }

  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()

  source.buffer = buffer
  filter.type = 'highpass'
  filter.frequency.value = frequency

  gain.gain.setValueAtTime(volume, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  source.connect(filter)
  filter.connect(gain)
  gain.connect(getOutput())

  source.onended = () => {
    source.disconnect()
    filter.disconnect()
    gain.disconnect()
  }

  source.start(now)
  source.stop(now + duration)
}

export function readAudioLevel(): number {
  if (
    !analyser ||
    !waveform ||
    audioContext?.state !== 'running'
  ) {
    return -60
  }

  analyser.getByteTimeDomainData(waveform)

  let sumOfSquares = 0

  for (const sample of waveform) {
    const normalized = (sample - 128) / 128
    sumOfSquares += normalized * normalized
  }

  const rms = Math.sqrt(sumOfSquares / waveform.length)

  if (rms === 0) {
    return -60
  }

  return Math.max(-60, Math.min(0, 20 * Math.log10(rms)))
}

export async function playDrum(id: DrumId): Promise<void> {
  const context = getAudioContext()

  if (context.state === 'suspended') {
    await context.resume()
  }

  if (context.state !== 'running') {
    throw new Error('Audio is unavailable. Please try again.')
  }

  switch (id) {
    case 'kick':
      playTone(context, 150, 40, 0.4, 0.65)
      break

    case 'snare':
      playNoise(context, 0.18, 1000, 0.35)
      playTone(context, 180, 80, 0.12, 0.2)
      break

    case 'hihat':
      playNoise(context, 0.07, 7000, 0.22)
      break

    case 'openhat':
      playNoise(context, 0.35, 6000, 0.2)
      break

    case 'tom':
      playTone(context, 220, 65, 0.35, 0.5)
      break

    case 'crash':
      playNoise(context, 0.8, 3500, 0.22)
      break

    case 'ride':
      playNoise(context, 0.45, 5000, 0.14)
      playTone(context, 900, 650, 0.3, 0.08)
      break
  }
}