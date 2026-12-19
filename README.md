# Lab 03 — Interactive React Applications

**Student ID:** 24522046  
**Course:** Web Application Development

Three interactive applications built with React and TypeScript, covering accessible event handling, polyphonic audio, concurrent playback, synchronized countdowns, optimistic updates, and list virtualization.

## Homework Overview

| Homework | Application | Main Concepts |
| --- | --- | --- |
| HW1 | Production Studio Drum Kit | Keyboard events, accessibility, Web Audio, visual feedback |
| HW2 | 88-Key Polyphonic Piano & FIFO Sequencer | React.memo, voice management, recording, asynchronous cancellation |
| HW3 | PUBG Vietnam Airdrop Arena | Anti-drift countdowns, optimistic claims, rollback, live simulation, virtualization |

Use the homework navigation buttons to switch between applications.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React 19 | Component-based interfaces and lifecycle management |
| TypeScript | Typed domain models and application logic |
| Vite | Development server and production builds |
| CSS | Responsive layouts and interaction states |
| Web Audio API | Synthesized instruments and audio analysis |
| ESLint | Static code checks |
| Vitest | Unit and integration tests |
| React Testing Library | User-interface and hook tests |
| jsdom | Browser-like test environment |
| React Developer Tools | Component profiling |
| Lighthouse | Performance and accessibility audits |

## Getting Started

### Prerequisites

- A Node.js version supported by the installed Vite release.
- npm.
- A modern browser with Web Audio API support.

### Installation

```bash
git clone https://github.com/votanvu2006/24522046_lab03.git
cd 24522046_lab03
npm ci
```

### Development

```bash
npm run dev
```

Open the local URL printed in the terminal. Vite may select another port if the default port is already occupied.

### Production Preview

```bash
npm run build
npm run preview
```

The production build is generated in `dist/`.

### Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the automated test suite |
| `npm run lint` | Run ESLint |
| `npm run build` | Check TypeScript and build for production |
| `npm run preview` | Preview the production build locally |

## Homework 1 — Production Studio Drum Kit

### Features

- Seven synthesized drum instruments.
- Keyboard, mouse, and touch interaction.
- Physical keyboard mapping through `KeyboardEvent.code`.
- Repeat protection for held shortcut keys.
- Shortcut isolation while editing form controls.
- Visual pad activation with `aria-pressed`.
- Polite announcements for the latest hit.
- History of the latest 20 hits.
- Session hit counter.
- Real-time audio signal meter.
- Responsive layout and visible keyboard focus.

### Keyboard Mapping

| Key | Instrument |
| --- | --- |
| W | Kick |
| A | Snare |
| S | Closed hi-hat |
| D | Open hi-hat |
| J | Tom |
| K | Crash |
| L | Ride |

Tab focuses controls. Enter or Space activates a focused pad.

Shortcuts ignore modified key combinations and active text composition.

### Audio Meter

Audio passes through a master gain and an analyser before reaching the output.

The meter displays the digital signal level in **dBFS**, with a display floor of **-60 dBFS**. It does not measure room noise or physical sound pressure.

### Usage

1. Select **HW1 · Drum Kit**.
2. Activate a pad or press its mapped shortcut.
3. Check the visual hit feedback, history, and output meter.
4. Type in Session notes to verify shortcut isolation.
5. Select Clear history to remove recent entries while retaining the session total.

## Homework 2 — 88-Key Polyphonic Piano & FIFO Sequencer

### Algorithmic Keyboard

The keyboard generates 88 notes from MIDI 21 to 108:

- Range: A0–C8.
- 52 white keys.
- 36 black keys.

Frequency is calculated using:

```ts
440 * 2 ** ((midi - 69) / 12)
```

The keyboard scrolls horizontally to expose the full range.

### Polyphonic Audio Engine

- Up to eight active held voices.
- FIFO voice stealing when another note exceeds the limit.
- A Map preserves voice insertion order.
- Attack, decay, sustain, and release envelope stages.
- Short gain ramps before oscillator shutdown.
- Audio cleanup when leaving the piano.

Released voices have a short release tail, so they may briefly overlap newly allocated voices.

### Recording and Replay

Recordings store:

```ts
type RecordedNote = {
  midi: number
  freqHz: number
  durationMs: number
  deltaMs: number
}
```

`deltaMs` is the interval from the previous note-on. For the first note, it is measured from recording start.

Replay supports:

- 0.5×, 1×, and 2× speed.
- Overlapping notes and chords.
- Timestamp-ordered note-on and note-off events.
- AbortController cancellation.
- Protection against a cancelled replay stopping a newer replay.

Playback speed changes timing and note duration while preserving pitch.

### Render Isolation

PianoKey uses `React.memo`.

Stable note objects and callbacks allow unchanged keys to skip rendering when another key changes its pressed state.

React Profiler evidence collected during development showed an individual PianoKey rendering while adjacent unchanged keys were skipped.

### Usage

1. Select **HW2 · Piano**.
2. Select Enable audio.
3. Hold piano keys using a pointer or touch.
4. Alternatively, focus a key with Tab and hold Enter or Space.
5. Select Record and play notes.
6. Select Stop recording.
7. Choose a replay speed and select Play.
8. Select Stop sequence / all notes to cancel playback.

Manual playing is disabled during replay. A new recording replaces the previous recording.

Playback stops when the window loses focus, the page becomes hidden, or the piano unmounts.

## Homework 3 — PUBG Vietnam Airdrop Arena

### Demo Scope

This application uses simulated API responses and esports data.

Prices, stock, schedules, rewards, and standings are demonstration values. No purchases, real rewards, or official PUBG service integrations are provided.

### Countdown and Drop Phases

Countdowns calculate remaining time from an epoch target:

```ts
Math.max(0, targetEpochMs - (Date.now() + serverOffsetMs))
```

They recalculate from the clock instead of subtracting one second per interval.

The timer hook supports a server-time offset and resynchronizes when the tab becomes visible or the window regains focus. The demo uses the local clock with the default zero offset.

| Phase | Meaning |
| --- | --- |
| WARMUP | The claim window has not opened |
| AIRDROP_LIVE | The window is open and stock is available |
| LOOTED_OUT | No stock remains during the open window |
| EXPIRED | The claim window has ended |

Prices use Vietnamese dong formatting through `Intl.NumberFormat`.

### Optimistic Claims

1. Validate the claim window and available stock.
2. Acquire an immediate in-flight request lock.
3. Deduct one item optimistically.
4. Disable the claim controls while waiting.
5. Reconcile stock after success.
6. Restore the deduction if the request fails.

The Test 409 rollback button simulates a rejected claim.

Resetting the demo or leaving the arena aborts pending requests. A reset creates a new session so old responses cannot overwrite its stock.

The request lock prevents duplicate in-flight requests for a drop. It does not implement account-based redemption limits or production transaction idempotency.

### Simulated Live Standings

Standings include:

- The Expendables.
- Cerberus Esports.
- Roy Esports.
- AGG.

The leaderboard supports:

- Squad-name search.
- Descending sorting by WWCD, placement points, or kill points.
- Deterministic tie-breaking.
- Simulated score changes every five seconds.
- Resynchronization after returning to the tab.

Displayed positions refer to the current filtered and sorted results.

### Virtualized Kill Feed

The feed contains 2,000 simulated historical events and supports filtering by squad.

| Setting | Value |
| --- | --- |
| Viewport height | 320 px |
| Row height | 64 px |
| Overscan | 3 rows per side |
| Maximum rendered rows | 12 |

Only the visible range and overscan rows are mounted. Changing the squad filter resets the scroll position.

The historical kill feed is independent of the live standings simulation.

### Usage

1. Select **HW3 · PUBG Arena**.
2. Observe the four drop phases.
3. Claim an available item and watch stock decrease immediately.
4. Use Test 409 rollback to verify stock restoration.
5. Reset demo drops to restart the demo session.
6. Search and sort the leaderboard.
7. Scroll and filter the virtualized kill feed.

## Source Organization

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | Homework navigation |
| `src/DrumKit.tsx` | Drum kit interface |
| `src/features/drum-kit/` | Drum synthesis and keyboard handling |
| `src/features/piano/` | Piano keyboard, voice engine, recording, and replay |
| `src/features/pubg-arena/` | Drop domain, mock API, timers, standings, and virtual feed |
| `src/App.css` | Shared and drum kit styles |
| `src/index.css` | Global styles |
| `public/` | Static browser assets |
| `AI_FAILURE_AUDIT.md` | Homework 3 AI-assisted development review |

Tests are colocated with the features they verify.

## Testing

Run:

```bash
npm test
npm run lint
npm run build
```

### Automated Coverage

| Area | Covered Behaviors |
| --- | --- |
| Piano notes | Note count, white/black distribution, MIDI range, tuning |
| Voice engine | FIFO stealing, duplicate notes, release ramps, stop behavior |
| Replay queue | Chords, playback speed, retrigger order, cancellation |
| Drop domain | Countdown arithmetic, server offset, phases, VND formatting |
| Mock claim API | Successful claims, conflicts, expiry, last-item contention, abort |
| Arena interface | Optimistic deduction, rollback, pending locks, reset isolation |
| Virtual feed | Bounded row count, partial-row scrolling, filter reset |
| Timer hook | Clock updates, visibility/focus resync, cleanup |
| Live standings | Score updates, seed immutability, visibility resync, cleanup |

Audio engine tests use Web Audio mocks. Listening tests in the browser are still needed to assess the actual sound.

## Accessibility and Quality Checks

The interfaces include semantic controls, labels, visible focus states, keyboard interaction, and reduced-motion support.

For manual verification:

- Navigate using Tab, Shift+Tab, Enter, and Space.
- Confirm drum shortcuts stay inactive while typing.
- Check focused controls remain visible.
- Test narrow layouts and browser zoom.
- Verify announcements with a screen reader.
- Check audio and pending-request cleanup when switching homework.

Local Lighthouse reports collected during development showed 100 in Performance, Accessibility, Best Practices, and SEO for the audited Drum Kit and Arena builds.

Scores apply to the measured builds and environment. Rerun Mobile and Desktop audits on the final production build after changes.

A Lighthouse Accessibility score of 100 does not establish complete WCAG 2.2 AA conformance.

## Data and Persistence

- No backend server or database is required.
- Recordings, notes, claims, and demo state are kept in memory.
- Reloading the page resets application state.
- Leaving a homework unmounts its interface; returning creates a new instance.
- Audio playback requires browser permission through a user interaction.

## Development Workflow

Each homework uses its own branch and pull request.

| Homework | Branch |
| --- | --- |
| HW1 | `feat/homework-1-drum-kit` |
| HW2 | `feat/homework-2-polyphonic-piano` |
| HW3 | `feat/homework-3-pubg-airdrop-arena` |

The README documents the combined application after the homework implementations.

## AI Failure Audit

See [AI_FAILURE_AUDIT.md](./AI_FAILURE_AUDIT.md) for the Homework 3 review:

1. Static standings initially missed the live-update requirement.
2. A filtered position label could be mistaken for an overall rank.
3. Virtual-list guidance understated the maximum rendered row count.

The audit distinguishes implementation, UI-label, and explanation/testing issues.
