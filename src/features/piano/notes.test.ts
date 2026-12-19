import { describe, expect, it } from 'vitest'
import { midiToFrequency, pianoNotes } from './notes'

describe('Piano note generation', () => {
  it('generates 88 unique notes from A0 to C8', () => {
    expect(pianoNotes).toHaveLength(88)
    expect(new Set(pianoNotes.map((note) => note.midi)).size).toBe(88)

    expect(pianoNotes[0]).toMatchObject({
      midi: 21,
      name: 'A0',
    })

    expect(pianoNotes[87]).toMatchObject({
      midi: 108,
      name: 'C8',
    })
  })

  it('generates 52 white keys and 36 black keys', () => {
    expect(pianoNotes.filter((note) => !note.isBlack)).toHaveLength(52)
    expect(pianoNotes.filter((note) => note.isBlack)).toHaveLength(36)
  })

  it('keeps MIDI notes consecutive', () => {
    pianoNotes.forEach((note, index) => {
      expect(note.midi).toBe(21 + index)
    })
  })

  it('calculates standard tuning frequencies', () => {
    expect(midiToFrequency(69)).toBe(440)
    expect(midiToFrequency(21)).toBeCloseTo(27.5, 5)
    expect(midiToFrequency(60)).toBeCloseTo(261.625565, 5)
    expect(midiToFrequency(108)).toBeCloseTo(4186.009045, 5)
  })

  it('doubles frequency for each octave', () => {
    for (let midi = 21; midi <= 96; midi += 1) {
      expect(midiToFrequency(midi + 12)).toBeCloseTo(
        midiToFrequency(midi) * 2,
        8,
      )
    }
  })
})