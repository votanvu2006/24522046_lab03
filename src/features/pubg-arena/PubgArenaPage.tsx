import { useEffect, useRef, useState } from 'react'
import ArenaLeaderboard from './ArenaLeaderboard'
import { createDemoDrops } from './demo-data'
import {
  formatCountdown,
  formatVnd,
  getDropPhase,
} from './domain'
import {
  ClaimApiError,
  MockPubgApi,
  type ClaimMode,
} from './mock-api'
import type { PubgCrateDrop } from './types'
import { usePubgAirdropTimer } from './usePubgAirdropTimer'
import './pubg-arena.css'

type DropCardProps = {
  drop: PubgCrateDrop
  api: MockPubgApi
}

function DropCard({ drop, api }: DropCardProps) {
  const [stock, setStock] = useState(drop.remainingStock)
  const [isPending, setIsPending] = useState(false)
  const [message, setMessage] = useState('')

  const inFlight = useRef(false)
  const requestRef = useRef<AbortController | null>(null)

  const { nowMs } = usePubgAirdropTimer(drop.dropOpensMs)

  const phase = getDropPhase(
    { ...drop, remainingStock: stock },
    nowMs,
  )

  const target =
    phase === 'WARMUP'
      ? drop.dropOpensMs
      : drop.dropClosesMs

  const remainingMs = Math.max(0, target - nowMs)

  const showCountdown =
    phase === 'WARMUP' || phase === 'AIRDROP_LIVE'

  useEffect(() => {
    return () => {
      requestRef.current?.abort()
    }
  }, [])

  async function claim(mode: ClaimMode) {
    // Lock immediately, before React updates the disabled buttons.
    if (inFlight.current) {
      return
    }

    const currentPhase = getDropPhase(
      { ...drop, remainingStock: stock },
      Date.now(),
    )

    if (currentPhase !== 'AIRDROP_LIVE') {
      setMessage('This drop is currently unavailable.')
      return
    }

    const controller = new AbortController()

    inFlight.current = true
    requestRef.current = controller

    setIsPending(true)
    setMessage('Claim pending. Stock temporarily reserved.')
    setStock((previous) => previous - 1)

    try {
      const result = await api.claim(
        drop.id,
        mode,
        controller.signal,
      )

      if (controller.signal.aborted) {
        return
      }

      setStock(result.remainingStock)
      setMessage('Claim confirmed.')
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }

      setStock((previous) => previous + 1)

      if (error instanceof ClaimApiError && error.status === 409) {
        setMessage(
          `409 Conflict: ${error.message} Stock deduction rolled back.`,
        )
      } else {
        setMessage('Claim failed. Stock deduction rolled back.')
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        inFlight.current = false

        if (!controller.signal.aborted) {
          setIsPending(false)
        }
      }
    }
  }

  const claimDisabled = isPending || phase !== 'AIRDROP_LIVE'

  return (
    <article
      className="arena-drop"
      aria-labelledby={`${drop.id}-title`}
    >
      <span
        className={`arena-phase arena-phase-${phase.toLowerCase()}`}
      >
        {phase.replaceAll('_', ' ')}
      </span>

      <h3 id={`${drop.id}-title`}>{drop.title}</h3>

      <p className="arena-price">{formatVnd(drop.priceVnd)}</p>

      <p>
        Remaining stock: <strong>{stock}</strong>
      </p>

      {showCountdown ? (
        <p className="arena-countdown">
          <span>
            {phase === 'WARMUP' ? 'Opens in' : 'Closes in'}
          </span>

          <strong>{formatCountdown(remainingMs)}</strong>
        </p>
      ) : (
        <p className="arena-unavailable">
          {phase === 'LOOTED_OUT'
            ? 'All items are reserved or claimed.'
            : 'This drop has ended.'}
        </p>
      )}

      <div className="arena-claim-actions">
        <button
          className="secondary-button"
          type="button"
          disabled={claimDisabled}
          onClick={() => {
            void claim('success')
          }}
        >
          {isPending ? 'Claim pending…' : 'Claim item'}
        </button>

        <button
          className="secondary-button"
          type="button"
          disabled={claimDisabled}
          onClick={() => {
            void claim('conflict')
          }}
        >
          Test 409 rollback
        </button>
      </div>

      <p
        className="arena-claim-message"
        role="status"
        aria-atomic="true"
      >
        {message}
      </p>
    </article>
  )
}

function createDemoSession() {
  const drops = createDemoDrops(Date.now())

  return {
    drops,
    api: new MockPubgApi(drops),
  }
}

function ArenaSession() {
  const [session] = useState(createDemoSession)

  return (
    <div className="arena-drop-grid">
      {session.drops.map((drop) => (
        <DropCard
          key={drop.id}
          drop={drop}
          api={session.api}
        />
      ))}
    </div>
  )
}

export default function PubgArenaPage() {
  const [sessionId, setSessionId] = useState(0)

  return (
    <main className="arena-page">
      <header>
        <p className="eyebrow">LAB 03 · HOMEWORK 03</p>
        <h1>PUBG Vietnam Airdrop Arena</h1>

        <p className="arena-intro">
          Championship tickets and crate drops with synchronized
          countdowns and optimistic claims.
        </p>

        <p className="arena-demo-notice">
          Coursework demo using a simulated API.
          Prices, stock, schedules, and rewards are simulated.
          No purchases or real rewards.
        </p>
      </header>

      <section
        className="arena-panel"
        aria-labelledby="drops-title"
      >
        <div className="arena-heading">
          <h2 id="drops-title">Ticket and crate drops</h2>

          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setSessionId((previous) => previous + 1)
            }}
          >
            Reset demo drops
          </button>
        </div>

        <p className="arena-intro">
          Claims reserve one item immediately.
          Requests take approximately 900 ms.
          Use Test 409 rollback to simulate a rejected claim.
        </p>

        <ArenaSession key={sessionId} />
      </section>

      <ArenaLeaderboard />
    </main>
  )
}