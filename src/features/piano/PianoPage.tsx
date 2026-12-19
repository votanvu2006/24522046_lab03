import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AudioTaskQueue,
  isPlaybackAbort,
  type PlaybackSpeed,
  type RecordedNote,
} from './AudioTaskQueue'
import { PianoKey } from './PianoKey'
import { midiToFrequency, pianoNotes } from './notes'
import { PolyphonicSynth } from './PolyphonicSynth'
import './piano.css'

type CapturedNote = {
  midi: number
  startedAt: number
  order: number
  durationMs: number
}

function createSession() {
  return {
    synth: null as PolyphonicSynth | null,
    queue: new AudioTaskQueue(),
    held: new Set<number>(),
    active: new Set<number>(),
    recordingStart: null as number | null,
    pending: new Map<number, CapturedNote>(),
    captured: [] as CapturedNote[],
    nextOrder: 0,
    runId: 0,
  }
}

function finishCapturedNote(
  session: ReturnType<typeof createSession>,
  midi: number,
  now: number,
) {
  const note = session.pending.get(midi)

  if (!note) {
    return
  }

  note.durationMs = Math.max(1, now - note.startedAt)
  session.captured.push(note)
  session.pending.delete(midi)
}

function buildRecording(
  captured: readonly CapturedNote[],
  recordingStart: number,
): RecordedNote[] {
  const sorted = [...captured].sort(
    (first, second) =>
      first.startedAt - second.startedAt ||
      first.order - second.order,
  )

  let previousOnset = recordingStart

  return sorted.map((note) => {
    const deltaMs = Math.max(0, note.startedAt - previousOnset)
    previousOnset = note.startedAt

    return {
      midi: note.midi,
      freqHz: midiToFrequency(note.midi),
      durationMs: note.durationMs,
      deltaMs,
    }
  })
}

export default function PianoPage() {
  const sessionRef = useRef(createSession())

  const [pressedNotes, setPressedNotes] = useState<Set<number>>(
    () => new Set(),
  )
  const [audioReady, setAudioReady] = useState(false)
  const [audioError, setAudioError] = useState('')
  const [notice, setNotice] = useState('Enable audio to start playing.')
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [recording, setRecording] = useState<RecordedNote[]>([])
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)

  const stopRecording = useCallback(() => {
    const session = sessionRef.current
    const startedAt = session.recordingStart

    if (startedAt === null) {
      return
    }

    const now = performance.now()

    for (const midi of [...session.pending.keys()]) {
      finishCapturedNote(session, midi, now)
    }

    const result = buildRecording(session.captured, startedAt)

    session.recordingStart = null
    session.pending.clear()
    session.captured = []

    setRecording(result)
    setIsRecording(false)
    setNotice(`Recording saved: ${result.length} notes.`)
  }, [])

  const stopEverything = useCallback(() => {
    const session = sessionRef.current

    // Invalidates replay requests still waiting for audio unlock.
    session.runId += 1
    session.queue.stop()
    session.synth?.stopAll()
    session.held.clear()
    session.active.clear()

    stopRecording()

    setPressedNotes(new Set())
    setIsPlaying(false)
  }, [stopRecording])

  useEffect(() => {
    const session = sessionRef.current
    const synth = new PolyphonicSynth(8)

    session.synth = synth

    function stopOnBlur() {
      stopEverything()
    }

    function stopWhenHidden() {
      if (document.hidden) {
        stopEverything()
      }
    }

    window.addEventListener('blur', stopOnBlur)
    document.addEventListener('visibilitychange', stopWhenHidden)

    return () => {
      window.removeEventListener('blur', stopOnBlur)
      document.removeEventListener(
        'visibilitychange',
        stopWhenHidden,
      )

      session.runId += 1
      session.queue.stop()
      session.held.clear()
      session.active.clear()
      session.pending.clear()
      session.captured = []
      session.recordingStart = null

      if (session.synth === synth) {
        session.synth = null
      }

      void synth.dispose().catch(() => {
        // No state updates after unmount.
      })
    }
  }, [stopEverything])

  async function enableAudio() {
    const session = sessionRef.current
    const synth = session.synth

    if (!synth) {
      return
    }

    try {
      await synth.unlock()

      if (session.synth !== synth) {
        return
      }

      setAudioReady(true)
      setAudioError('')
      setNotice('Audio enabled. Hold a piano key to play.')
    } catch {
      if (session.synth === synth) {
        setAudioError('Unable to enable audio. Please try again.')
      }
    }
  }

  const noteOn = useCallback((midi: number) => {
    const session = sessionRef.current
    const synth = session.synth

    if (!synth || session.held.has(midi)) {
      return
    }

    try {
      const stolenMidi = synth.noteOn(midi)
      const now = performance.now()

      session.held.add(midi)

      if (stolenMidi !== null) {
        session.active.delete(stolenMidi)
        finishCapturedNote(session, stolenMidi, now)

        const name = pianoNotes.find(
          (note) => note.midi === stolenMidi,
        )?.name

        setNotice(`FIFO: released oldest note ${name ?? stolenMidi}.`)
      }

      session.active.add(midi)

      if (session.recordingStart !== null) {
        session.pending.set(midi, {
          midi,
          startedAt: now,
          order: session.nextOrder,
          durationMs: 0,
        })

        session.nextOrder += 1
      }

      setPressedNotes(new Set(session.active))
      setAudioError('')
    } catch {
      setAudioError('Enable audio before playing the piano.')
    }
  }, [])

  const noteOff = useCallback((midi: number) => {
    const session = sessionRef.current

    session.held.delete(midi)
    session.synth?.noteOff(midi)
    finishCapturedNote(session, midi, performance.now())

    if (session.active.delete(midi)) {
      setPressedNotes(new Set(session.active))
    }
  }, [])

  function startRecording() {
    stopEverything()

    const session = sessionRef.current

    session.pending.clear()
    session.captured = []
    session.nextOrder = 0
    session.recordingStart = performance.now()

    setRecording([])
    setIsRecording(true)
    setNotice('Recording. Play notes, then select Stop recording.')
  }

  function finishRecording() {
    stopRecording()

    const session = sessionRef.current

    session.synth?.stopAll()
    session.held.clear()
    session.active.clear()
    setPressedNotes(new Set())
  }

  async function playRecording() {
    const session = sessionRef.current
    const synth = session.synth

    if (!synth || recording.length === 0) {
      return
    }

    stopEverything()

    const runId = session.runId
    setIsPlaying(true)
    setNotice(`Playing recording at ${speed}×.`)

    try {
      await synth.unlock()

      if (
        session.runId !== runId ||
        session.synth !== synth
      ) {
        return
      }

      setAudioReady(true)
      setAudioError('')

      await session.queue.play(recording, speed, {
        noteOn: (midi) => {
          const stolenMidi = synth.noteOn(midi)

          if (stolenMidi !== null) {
            session.active.delete(stolenMidi)
          }

          session.active.add(midi)
          setPressedNotes(new Set(session.active))
        },

        noteOff: (midi) => {
          synth.noteOff(midi)

          if (session.active.delete(midi)) {
            setPressedNotes(new Set(session.active))
          }
        },

        stopAll: () => {
          synth.stopAll()
          session.active.clear()

          if (session.runId === runId) {
            setPressedNotes(new Set())
          }
        },
      })

      if (session.runId === runId) {
        setNotice('Playback finished.')
      }
    } catch (error) {
      if (
        session.runId === runId &&
        !isPlaybackAbort(error)
      ) {
        setAudioError('Unable to replay this recording.')
      }
    } finally {
      if (session.runId === runId) {
        setIsPlaying(false)
      }
    }
  }

  function stopSequence() {
    stopEverything()
    setNotice('Sequence stopped. Pending playback tasks cancelled.')
  }

  const activeNames = pianoNotes
    .filter((note) => pressedNotes.has(note.midi))
    .map((note) => note.name)

  return (
    <main className="piano-page">
      <header>
        <p className="eyebrow">LAB 03 · HOMEWORK 02</p>
        <h1>88-Key Polyphonic Piano</h1>

        <p className="piano-intro">
          Play eight simultaneous voices, record a performance,
          and replay it with a concurrent FIFO sequencer.
        </p>
      </header>

      <section
        className="piano-panel"
        aria-labelledby="sequencer-title"
      >
        <h2 id="sequencer-title">Recording and replay</h2>

        <p className="piano-intro">
          Enable audio before recording. A new recording replaces
          the previous one. Replay preserves note timing and chords.
        </p>

        <div className="piano-stats">
          <button
            className="secondary-button"
            type="button"
            disabled={isPlaying || isRecording}
            onClick={() => {
              void enableAudio()
            }}
          >
            {audioReady ? 'Resume audio' : 'Enable audio'}
          </button>

          <button
            className="secondary-button"
            type="button"
            disabled={!audioReady || isRecording || isPlaying}
            onClick={startRecording}
          >
            Record
          </button>

          <button
            className="secondary-button"
            type="button"
            disabled={!isRecording}
            onClick={finishRecording}
          >
            Stop recording
          </button>

          <button
            className="secondary-button"
            type="button"
            disabled={
              recording.length === 0 || isRecording || isPlaying
            }
            onClick={() => {
              void playRecording()
            }}
          >
            Play
          </button>

          <button
            className="secondary-button"
            type="button"
            onClick={stopSequence}
          >
            Stop sequence / all notes
          </button>
        </div>

        <label htmlFor="playback-speed">Playback speed</label>

        <select
          id="playback-speed"
          value={speed}
          disabled={isPlaying || isRecording}
          onChange={(event) => {
            const value = Number(event.target.value)

            if (value === 0.5 || value === 1 || value === 2) {
              setSpeed(value)
            }
          }}
        >
          <option value={0.5}>0.5×</option>
          <option value={1}>1×</option>
          <option value={2}>2×</option>
        </select>

        <p role="status" className="piano-intro">
          {notice}
        </p>

        {audioError && (
          <p className="error-message" role="alert">
            {audioError}
          </p>
        )}

        <p className="piano-intro">
          Saved notes: {recording.length}
          {' · '}
          Recording: {isRecording ? 'Yes' : 'No'}
          {' · '}
          Playback: {isPlaying ? 'Running' : 'Stopped'}
        </p>
      </section>

      <section
        className="piano-panel"
        aria-labelledby="keyboard-title"
      >
        <h2 id="keyboard-title">Piano keyboard</h2>

        <p id="keyboard-help" className="piano-intro">
          Hold a key with your mouse or touch. You can also focus
          a key with Tab and hold Enter or Space.
          Scroll horizontally to explore all 88 keys.
          Manual playing is disabled during replay.
        </p>

        <div className="piano-stats">
          <span>88 keys</span>
          <span>52 white</span>
          <span>36 black</span>
          <span>A0–C8</span>
          <span>Active voices: {pressedNotes.size}/8</span>
        </div>

        <div
          className="piano-scroll"
          role="region"
          aria-label="Scrollable piano keyboard"
          aria-describedby="keyboard-help"
          tabIndex={0}
        >
          <fieldset className="piano-fieldset" disabled={isPlaying}>
            <legend className="piano-legend">88 piano keys</legend>

            <div className="piano-keyboard">
              {pianoNotes.map((note) => (
                <PianoKey
                  key={note.midi}
                  note={note}
                  isPressed={pressedNotes.has(note.midi)}
                  onNoteOn={noteOn}
                  onNoteOff={noteOff}
                />
              ))}
            </div>
          </fieldset>
        </div>

        <p className="piano-status">
          Active notes: {activeNames.join(', ') || 'None'}
        </p>
      </section>
    </main>
  )
}