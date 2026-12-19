import { useState } from 'react'
import DrumKit from './DrumKit'
import PianoPage from './features/piano/PianoPage'
import PubgArenaPage from './features/pubg-arena/PubgArenaPage'

type Homework = 'drums' | 'piano' | 'pubg'

export default function App() {
  const [homework, setHomework] = useState<Homework>('pubg')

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

        <button
          type="button"
          aria-pressed={homework === 'pubg'}
          onClick={() => setHomework('pubg')}
        >
          HW3 · PUBG Arena
        </button>
      </nav>

      {homework === 'drums' && <DrumKit />}
      {homework === 'piano' && <PianoPage />}
      {homework === 'pubg' && <PubgArenaPage />}
    </>
  )
}