import { useCallback, useEffect, useRef, useState } from 'react'
import {
  playDrum,
  readAudioLevel,
  type DrumId,
} from './features/drum-kit/audio'
import { useDrumKeyboard } from './features/drum-kit/useDrumKeyboard'
import './App.css'

const pads = [
  { id: 'kick', key: 'W', name: 'Kick', description: 'Bass drum' },
  { id: 'snare', key: 'A', name: 'Snare', description: 'Snare drum' },
  { id: 'hihat', key: 'S', name: 'Hi-hat', description: 'Closed hi-hat' },
  { id: 'openhat', key: 'D', name: 'Open hat', description: 'Open hi-hat' },
  { id: 'tom', key: 'J', name: 'Tom', description: 'Low tom' },
  { id: 'crash', key: 'K', name: 'Crash', description: 'Crash cymbal' },
  { id: 'ride', key: 'L', name: 'Ride', description: 'Ride cymbal' },
] as const

type Hit = {
  id: number
  name: string
  shortcut: string
  time: string
}

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function App() {
  const [activePads, setActivePads] = useState<Set<DrumId>>(new Set())
  const [lastHit, setLastHit] = useState('No hits yet')
  const [audioError, setAudioError] = useState('')
  const [history, setHistory] = useState<Hit[]>([])
  const [totalHits, setTotalHits] = useState(0)
  const [levelDb, setLevelDb] = useState(-60)

  const timers = useRef(new Map<DrumId, number>())
  const hitCount = useRef(0)

  useEffect(() => {
    const pendingTimers = timers.current

    return () => {
      pendingTimers.forEach((timer) => window.clearTimeout(timer))
      pendingTimers.clear()
    }
  }, [])

  useEffect(() => {
    const interval = window.setInterval(() => {
      setLevelDb(readAudioLevel())
    }, 50)

    return () => {
      window.clearInterval(interval)
    }
  }, [])

  const triggerPad = useCallback((id: DrumId) => {
    const pad = pads.find((item) => item.id === id)

    if (!pad) {
      return
    }

    hitCount.current += 1

    const hit: Hit = {
      id: hitCount.current,
      name: pad.name,
      shortcut: pad.key,
      time: timeFormatter.format(new Date()),
    }

    setTotalHits(hit.id)
    setLastHit(`Hit ${hit.id}: ${pad.name}`)
    setHistory((previous) => [hit, ...previous].slice(0, 20))
    setActivePads((previous) => new Set(previous).add(id))

    const previousTimer = timers.current.get(id)

    if (previousTimer !== undefined) {
      window.clearTimeout(previousTimer)
    }

    const timer = window.setTimeout(() => {
      setActivePads((previous) => {
        const next = new Set(previous)
        next.delete(id)
        return next
      })

      timers.current.delete(id)
    }, 150)

    timers.current.set(id, timer)

    void playDrum(id)
      .then(() => setAudioError(''))
      .catch(() => {
        setAudioError(
          'Unable to play audio. Visual hit feedback is still available.',
        )
      })
  }, [])

  useDrumKeyboard(triggerPad)

  function clearHistory() {
    setHistory([])
    setLastHit('Hit history cleared.')
  }

  const meterPercentage = ((levelDb + 60) / 60) * 100
  const levelLabel =
    levelDb <= -60 ? 'Silent' : `${levelDb.toFixed(1)} dBFS`

  return (
    <div className="studio">
      <a className="skip-link" href="#drum-kit">
        Skip to drum pads
      </a>

      <header className="studio-header">
        <p className="eyebrow">LAB 03 ┬╖ HOMEWORK 01</p>
        <h1>Production Studio Drum Kit</h1>
        <p className="intro">
          Make a beat with your keyboard, mouse, or touch.
          Every hit has a visual response.
        </p>
      </header>

      <main>
        <section
          className="panel"
          id="drum-kit"
          aria-labelledby="drum-kit-title"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">YOUR INSTRUMENT</p>
              <h2 id="drum-kit-title">Drum pads</h2>
            </div>

            <span className="badge">7 instruments</span>
          </div>

          <p className="instructions" id="pad-instructions">
            Press W, A, S, D, J, K, or L to play.
            You can also click a pad, or focus it with Tab
            and press Enter or Space. Hold a shortcut key
            to trigger only one hit.
          </p>

          <div className="pad-grid" aria-describedby="pad-instructions">
            {pads.map((pad) => {
              const isActive = activePads.has(pad.id)

              return (
                <button
                  className={`drum-pad${isActive ? ' is-active' : ''}`}
                  key={pad.id}
                  type="button"
                  aria-pressed={isActive}
                  aria-keyshortcuts={pad.key.toLowerCase()}
                  aria-label={`${pad.name}, keyboard shortcut ${pad.key}`}
                  onClick={() => triggerPad(pad.id)}
                  onKeyDown={(event) => {
                    if (
                      event.repeat &&
                      (event.key === 'Enter' || event.key === ' ')
                    ) {
                      event.preventDefault()
                    }
                  }}
                >
                  <kbd aria-hidden="true">{pad.key}</kbd>

                  <span className="pad-name">{pad.name}</span>

                  <span className="pad-description">
                    {isActive ? 'HIT!' : pad.description}
                  </span>
                </button>
              )
            })}
          </div>

          {audioError && (
            <p className="error-message" role="alert">
              {audioError}
            </p>
          )}
        </section>

        <div className="feedback-grid">
          <section className="panel" aria-labelledby="meter-title">
            <p className="eyebrow">AUDIO SIGNAL</p>
            <h2 id="meter-title">Output level</h2>

            <p className="meter-value" aria-hidden="true">
              {levelLabel}
            </p>

            <div
              className="level-meter"
              role="meter"
              aria-label="Output signal level"
              aria-valuemin={-60}
              aria-valuemax={0}
              aria-valuenow={Number(levelDb.toFixed(1))}
              aria-valuetext={
                levelDb <= -60
                  ? 'Silent, at or below minus 60 dBFS'
                  : `${levelDb.toFixed(1)} dBFS`
              }
              aria-describedby="meter-help"
            >
              <div
                className="level-meter-fill"
                style={{ width: `${meterPercentage}%` }}
              />
            </div>

            <div className="meter-scale" aria-hidden="true">
              <span>-60</span>
              <span>-30</span>
              <span>0 dBFS</span>
            </div>

            <p className="helper-text" id="meter-help">
              Measures the digital audio signal, not room noise.
              The display floor is -60 dBFS.
            </p>
          </section>

          <section className="panel" aria-labelledby="activity-title">
            <p className="eyebrow">VISUAL FEEDBACK</p>
            <h2 id="activity-title">Latest hit</h2>

            <p className="latest-hit">
              <output aria-live="polite" aria-atomic="true">
                {lastHit}
              </output>
            </p>

            <p className="helper-text">
              Total hits this session: <strong>{totalHits}</strong>
            </p>

            <p className="helper-text">
              Each hit appears visually, even when audio is unavailable.
            </p>
          </section>
        </div>

        <section className="panel" aria-labelledby="history-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SESSION ACTIVITY</p>
              <h2 id="history-title">Hit history</h2>
            </div>

            <button
              className="secondary-button"
              type="button"
              onClick={clearHistory}
              disabled={history.length === 0}
            >
              Clear history
            </button>
          </div>

          <p className="helper-text">
            Showing the latest 20 hits, newest first.
            Clearing history keeps the session total.
          </p>

          {history.length === 0 ? (
            <p className="empty-state">
              No hits recorded. Play a pad to start.
            </p>
          ) : (
            <ol className="hit-history" aria-label="Recent drum hits">
              {history.map((hit) => (
                <li className="history-item" key={hit.id}>
                  <span className="history-number">#{hit.id}</span>
                  <span className="history-name">{hit.name}</span>
                  <kbd>{hit.shortcut}</kbd>
                  <span className="history-time">{hit.time}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel" aria-labelledby="notes-title">
          <h2 id="notes-title">Session notes</h2>

          <label className="notes-label" htmlFor="session-notes">
            Write notes here to check that drum shortcuts stay inactive
            while typing.
          </label>

          <textarea
            id="session-notes"
            rows={3}
            placeholder="Try typing W, A, S, D, J, K, L here..."
          />
        </section>
      </main>

      <footer>
        <p>Production Studio ┬╖ Built for everyone to play.</p>
      </footer>
    </div>
  )
}

export default App
