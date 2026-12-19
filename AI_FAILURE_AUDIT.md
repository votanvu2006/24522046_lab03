# AI Failure Audit — Homework 3

## Scope

This audit documents issues found while reviewing AI-assisted code
and guidance for the PUBG Vietnam Airdrop Arena.

The application uses a simulated API and simulated esports data.
It does not connect to official PUBG services.

The findings below distinguish a missing feature, an ambiguous UI
label, and an incorrect explanation with missing regression coverage.

## Finding 1 — Static standings did not satisfy the live requirement

### Original issue

The initial ArenaLeaderboard rendered demoStandings directly.
Filtering and sorting worked, but standings never changed over time.

### Impact

The implementation did not satisfy the requested Live Leaderboard
behavior.

### Correction

Added useLiveStandings to derive simulated score updates every
five seconds.

The hook calculates the update number from elapsed wall-clock time,
resynchronizes on focus and visibility changes, and removes its
timer and listeners on unmount.

The UI explicitly identifies the scores as simulated results.

### Verification

useLiveStandings.test.tsx checks:

- Score updates after five seconds.
- Seed data is not mutated.
- Immediate resynchronization when returning to a visible tab.
- Timer cleanup on unmount.

### Limitation

This is a live simulation, not an official match-data integration.
The static kill-feed history is independent of simulated standings.

## Finding 2 — Filtered position could be mistaken for overall rank

### Original issue

The initial table used the heading "Position" and displayed index + 1
after filtering.

Searching for one squad therefore displayed position 1, which could
be mistaken for that squad's overall championship rank.

### Impact

The UI label did not explain what the displayed number represented.

### Correction

Changed the heading to "Position in filtered results".

The number intentionally represents the position within the current
filtered and sorted result set, rather than an overall tournament rank.

### Verification

Search for a single squad.

The table should show position 1 beneath the explicit
"Position in filtered results" heading.

### Limitation

The application does not calculate an independently preserved
overall tournament rank.

## Finding 3 — Virtual-list row bound was explained incorrectly

### Original issue

AI guidance stated that the virtual list rendered approximately
8–11 rows.

The initial regression test covered the top of the list but did not
cover scrolling between row boundaries.

### Impact

The explanation understated the actual maximum and left an important
virtualization boundary case untested.

### Correction

Clarified the maximum as 12 rendered rows for the current settings:

- Viewport height: 320 px.
- Row height: 64 px.
- Up to 6 partially or fully visible rows.
- Overscan: 3 rows before and 3 rows after.

Added a regression test at scrollTop 641 px.

The virtualization algorithm itself did not require modification.

### Verification

PubgArenaPage.test.tsx checks that the fractional-row scroll case
renders 12 rows and starts at the expected list position.

Other tests check the initial bounded row count and resetting scroll
position when changing squad filters.

## Validation commands

Run after the final changes:

```powershell
npm test
npm run lint
npm run build