// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import PubgArenaPage from './PubgArenaPage'

function getCrateCard(): HTMLElement {
  return screen.getByRole('article', {
    name: 'G-Coin Contraband Crate',
  })
}

function getStock(card: HTMLElement): string | null {
  return within(card).getByText(/Remaining stock:/).textContent
}

describe('PUBG Arena interface', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2030-01-01T00:00:00Z'))
  })

  afterEach(() => {
    cleanup()
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('deducts stock immediately and confirms the claim', async () => {
    render(<PubgArenaPage />)

    const card = getCrateCard()

    expect(getStock(card)).toContain('8')

    fireEvent.click(
      within(card).getByRole('button', {
        name: 'Claim item',
      }),
    )

    expect(getStock(card)).toContain('7')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })

    expect(getStock(card)).toContain('7')
    expect(
      within(card).getByRole('status').textContent,
    ).toContain('Claim confirmed.')
  })

  it('rolls back the optimistic deduction after a 409', async () => {
    render(<PubgArenaPage />)

    const card = getCrateCard()

    fireEvent.click(
      within(card).getByRole('button', {
        name: 'Test 409 rollback',
      }),
    )

    expect(getStock(card)).toContain('7')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })

    expect(getStock(card)).toContain('8')
    expect(
      within(card).getByRole('status').textContent,
    ).toContain('409 Conflict')
  })

  it('disables both claim actions while a request is pending', async () => {
    render(<PubgArenaPage />)

    const card = getCrateCard()

    const claimButton = within(card).getByRole('button', {
      name: 'Claim item',
    }) as HTMLButtonElement

    fireEvent.click(claimButton)
    fireEvent.click(claimButton)

    const pendingButton = within(card).getByRole('button', {
      name: 'Claim pending…',
    }) as HTMLButtonElement

    const conflictButton = within(card).getByRole('button', {
      name: 'Test 409 rollback',
    }) as HTMLButtonElement

    expect(pendingButton.disabled).toBe(true)
    expect(conflictButton.disabled).toBe(true)
    expect(getStock(card)).toContain('7')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })

    expect(getStock(card)).toContain('7')
  })

  it('does not let an old request overwrite a reset session', async () => {
    render(<PubgArenaPage />)

    fireEvent.click(
      within(getCrateCard()).getByRole('button', {
        name: 'Claim item',
      }),
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reset demo drops',
      }),
    )

    expect(getStock(getCrateCard())).toContain('8')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })

    expect(getStock(getCrateCard())).toContain('8')
    expect(
      within(getCrateCard()).getByRole('status').textContent,
    ).toBe('')
  })

  it('renders a bounded number of rows for 2000 feed events', () => {
    render(<PubgArenaPage />)

    const list = screen.getByRole('list', {
      name: 'Kill events',
    })

    const rows = within(list).getAllByRole('listitem')

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(12)
    expect(rows[0].getAttribute('aria-setsize')).toBe('2000')
  })

  it('renders at most 12 rows when scrolling between row boundaries', () => {
    render(<PubgArenaPage />)

    const viewport = screen.getByRole('region', {
      name: 'Scrollable simulated kill feed',
    })

    fireEvent.scroll(viewport, {
      target: { scrollTop: 641 },
    })

    const list = screen.getByRole('list', {
      name: 'Kill events',
    })

    const rows = within(list).getAllByRole('listitem')

    expect(rows).toHaveLength(12)
    expect(rows[0].getAttribute('aria-posinset')).toBe('8')
  })

  it('resets feed scrolling when the squad filter changes', () => {
    render(<PubgArenaPage />)

    const viewport = screen.getByRole('region', {
      name: 'Scrollable simulated kill feed',
    })

    fireEvent.scroll(viewport, {
      target: { scrollTop: 64_000 },
    })

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Filter by squad',
      }),
      {
        target: { value: 'ces' },
      },
    )

    expect(viewport.scrollTop).toBe(0)

    const list = screen.getByRole('list', {
      name: 'Kill events',
    })

    const rows = within(list).getAllByRole('listitem')

    expect(rows[0].getAttribute('aria-posinset')).toBe('1')
    expect(rows[0].getAttribute('aria-setsize')).toBe('500')

    for (const row of rows) {
      expect(row.textContent).toContain('CES_Player')
    }
  })
})