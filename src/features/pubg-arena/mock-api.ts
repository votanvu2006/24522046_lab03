import type { PubgCrateDrop } from './types'

export type ClaimMode = 'success' | 'conflict'

export class ClaimApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ClaimApiError'
    this.status = status
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Request cancelled.', 'AbortError'))
      return
    }

    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    function onAbort() {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      reject(new DOMException('Request cancelled.', 'AbortError'))
    }

    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export class MockPubgApi {
  private readonly drops: Map<string, PubgCrateDrop>

  constructor(drops: readonly PubgCrateDrop[]) {
    this.drops = new Map(
      drops.map((drop) => [drop.id, { ...drop }]),
    )
  }

  async claim(
    dropId: string,
    mode: ClaimMode,
    signal: AbortSignal,
  ): Promise<{ remainingStock: number }> {
    await wait(900, signal)

    if (signal.aborted) {
      throw new DOMException('Request cancelled.', 'AbortError')
    }

    const drop = this.drops.get(dropId)

    if (!drop) {
      throw new ClaimApiError(404, 'Drop not found.')
    }

    const now = Date.now()

    if (now < drop.dropOpensMs || now >= drop.dropClosesMs) {
      throw new ClaimApiError(409, 'The claim window is not open.')
    }

    if (drop.remainingStock <= 0) {
      throw new ClaimApiError(409, 'This drop is sold out.')
    }

    if (mode === 'conflict') {
      throw new ClaimApiError(
        409,
        'Simulated conflict: claim rejected.',
      )
    }

    const remainingStock = drop.remainingStock - 1

    this.drops.set(dropId, {
      ...drop,
      remainingStock,
    })

    return { remainingStock }
  }
}