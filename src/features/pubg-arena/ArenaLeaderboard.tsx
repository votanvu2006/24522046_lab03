import { useMemo, useRef, useState } from 'react'
import {
  demoKillFeed,
  demoStandings,
} from './leaderboard-data'
import { useLiveStandings } from './useLiveStandings'
import type { PubgVnSquadStanding } from './types'

type SortMetric = 'wwcdCount' | 'placementPts' | 'killPts'

const ROW_HEIGHT = 64
const VIEWPORT_HEIGHT = 320
const OVERSCAN = 3

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function sortStandings(
  standings: readonly PubgVnSquadStanding[],
  metric: SortMetric,
): PubgVnSquadStanding[] {
  return [...standings].sort(
    (first, second) =>
      second[metric] - first[metric] ||
      second.wwcdCount - first.wwcdCount ||
      second.placementPts - first.placementPts ||
      second.killPts - first.killPts ||
      first.squadId.localeCompare(second.squadId),
  )
}

export default function ArenaLeaderboard() {
  const { standings: liveStandings, tick } = useLiveStandings()

  const [query, setQuery] = useState('')
  const [metric, setMetric] = useState<SortMetric>('wwcdCount')
  const [selectedSquad, setSelectedSquad] = useState('all')
  const [scrollTop, setScrollTop] = useState(0)

  const viewportRef = useRef<HTMLDivElement | null>(null)

  const standings = useMemo(() => {
    const search = normalizeSearch(query)

    return sortStandings(
      liveStandings.filter((squad) =>
        normalizeSearch(squad.squadName).includes(search),
      ),
      metric,
    )
  }, [query, metric, liveStandings])

  const events = useMemo(
    () =>
      demoKillFeed.filter(
        (event) =>
          selectedSquad === 'all' ||
          event.squadId === selectedSquad,
      ),
    [selectedSquad],
  )

  const maxScroll = Math.max(
    0,
    events.length * ROW_HEIGHT - VIEWPORT_HEIGHT,
  )
  const effectiveScroll = Math.min(scrollTop, maxScroll)

  const startIndex = Math.max(
    0,
    Math.floor(effectiveScroll / ROW_HEIGHT) - OVERSCAN,
  )

  const endIndex = Math.min(
    events.length,
    Math.ceil(
      (effectiveScroll + VIEWPORT_HEIGHT) / ROW_HEIGHT,
    ) + OVERSCAN,
  )

  const visibleEvents = events.slice(startIndex, endIndex)

  function changeSquad(value: string) {
    setSelectedSquad(value)
    setScrollTop(0)

    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0
    }
  }

  return (
    <>
      <section
        className="arena-panel"
        aria-labelledby="leaderboard-title"
      >
        <h2 id="leaderboard-title">Vietnam squad leaderboard</h2>

        <p className="arena-intro">
          Live simulation: standings update every 5 seconds.
          These are not official match results.
          Ties use WWCD, placement points, kill points, then squad ID.
        </p>

        <p className="arena-intro">
          Simulation update: {tick}
        </p>

        <div className="arena-filters">
          <label>
            Search squad
            <input
              type="search"
              value={query}
              placeholder="Find a squad..."
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <label>
            Sort by
            <select
              value={metric}
              onChange={(event) => {
                const value = event.target.value

                if (
                  value === 'wwcdCount' ||
                  value === 'placementPts' ||
                  value === 'killPts'
                ) {
                  setMetric(value)
                }
              }}
            >
              <option value="wwcdCount">WWCD</option>
              <option value="placementPts">Placement points</option>
              <option value="killPts">Kill points</option>
            </select>
          </label>
        </div>

        <div className="arena-table-scroll">
          <table className="arena-table">
            <caption>
              Demo standings · {standings.length} matching squads
            </caption>

            <thead>
              <tr>
                <th scope="col">Position in filtered results</th>
                <th scope="col">Squad</th>
                <th
                  scope="col"
                  aria-sort={
                    metric === 'wwcdCount' ? 'descending' : undefined
                  }
                >
                  WWCD
                </th>
                <th
                  scope="col"
                  aria-sort={
                    metric === 'placementPts' ? 'descending' : undefined
                  }
                >
                  Placement
                </th>
                <th
                  scope="col"
                  aria-sort={
                    metric === 'killPts' ? 'descending' : undefined
                  }
                >
                  Kills
                </th>
              </tr>
            </thead>

            <tbody>
              {standings.map((squad, index) => (
                <tr key={squad.squadId}>
                  <td>{index + 1}</td>
                  <th scope="row">{squad.squadName}</th>
                  <td>{squad.wwcdCount}</td>
                  <td>{squad.placementPts}</td>
                  <td>{squad.killPts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {standings.length === 0 && (
          <p role="status">No matching squads.</p>
        )}
      </section>

      <section
        className="arena-panel"
        aria-labelledby="kill-feed-title"
      >
        <h2 id="kill-feed-title">Kill feed</h2>

        <p className="arena-intro">
          Simulated event history, newest first.
          Scroll inside the feed to browse the virtual list.
          This event history is independent of the live standings demo.
        </p>

        <div className="arena-filters">
          <label>
            Filter by squad
            <select
              value={selectedSquad}
              onChange={(event) => changeSquad(event.target.value)}
            >
              <option value="all">All squads</option>

              {demoStandings.map((squad) => (
                <option key={squad.squadId} value={squad.squadId}>
                  {squad.squadName}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="arena-feed-summary" role="status">
          {events.length} events · {visibleEvents.length} rows rendered
        </p>

        <div
          ref={viewportRef}
          className="arena-feed-viewport"
          role="region"
          aria-label="Scrollable simulated kill feed"
          tabIndex={0}
          style={{ height: VIEWPORT_HEIGHT }}
          onScroll={(event) => {
            setScrollTop(event.currentTarget.scrollTop)
          }}
        >
          <div
            className="arena-feed-list"
            role="list"
            aria-label="Kill events"
            style={{ height: events.length * ROW_HEIGHT }}
          >
            {visibleEvents.map((event, offset) => {
              const index = startIndex + offset

              return (
                <div
                  className="arena-feed-row"
                  role="listitem"
                  aria-posinset={index + 1}
                  aria-setsize={events.length}
                  key={event.id}
                  style={{
                    height: ROW_HEIGHT,
                    top: index * ROW_HEIGHT,
                  }}
                >
                  <span className="arena-feed-time">
                    {event.matchTime}
                  </span>

                  <div className="arena-feed-detail">
                    <strong>{event.attacker}</strong>
                    <span> eliminated {event.victim}</span>
                    <span className="arena-feed-weapon">
                      {event.weapon}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </>
  )
}