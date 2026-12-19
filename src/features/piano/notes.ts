export type PianoNote = {
  midi: number
  name: string
  frequency: number
  isBlack: boolean
  whiteIndex: number
}

const noteNames = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

const blackPitchClasses = new Set([1, 3, 6, 8, 10])

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

function generatePianoNotes(): PianoNote[] {
  let whiteIndex = 0

  return Array.from({ length: 88 }, (_, index) => {
    const midi = index + 21
    const pitchClass = midi % 12
    const octave = Math.floor(midi / 12) - 1
    const isBlack = blackPitchClasses.has(pitchClass)

    const note: PianoNote = {
      midi,
      name: `${noteNames[pitchClass]}${octave}`,
      frequency: midiToFrequency(midi),
      isBlack,
      whiteIndex,
    }

    if (!isBlack) {
      whiteIndex += 1
    }

    return note
  })
}

export const pianoNotes = generatePianoNotes()