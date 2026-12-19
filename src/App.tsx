import { useState } from 'react'
import DrumKit from './DrumKit'
import PianoPage from './features/piano/PianoPage'

type Homework = 'drums' | 'piano'

export default function App() {
  const [homework, setHomework] = useState<Homework>('piano')

  return (
    <>
      <nav className="homework-nav" aria-label="Homework selection">
        <button
          type="button"
          aria-pressed={homework === 'drums'}
          onClick={() => setHomework('drums')}
        >
          HW1 · Drum Kit
        </button>

        <button
          type="button"
          aria-pressed={homework === 'piano'}
          onClick={() => setHomework('piano')}
        >
          HW2 · Piano
        </button>
      </nav>

      {homework === 'drums' ? <DrumKit /> : <PianoPage />}
    </>
  )
}