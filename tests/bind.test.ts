import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { html } from '../src/html'
import { svg } from '../src/svg'
import { watch } from '../src/lifecycle'
import { type App } from '../src/types'

const owners: App[] = []
const frames = new Map<number, FrameRequestCallback>()
let nextFrame = 0
const frame = () => {
  const pending = [...frames.values()]

  frames.clear()
  pending.forEach((callback) => callback(0))
}
const owner = () => {
  const app = html('div')

  owners.push(app)
  return app
}

beforeEach(() => {
  const dom = new JSDOM('<!DOCTYPE html><body></body>')

  vi.useFakeTimers()
  for (const key of ['document', 'HTMLElement', 'SVGElement', 'Element', 'MutationObserver']) {
    vi.stubGlobal(key, Reflect.get(dom.window, key))
  }
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      nextFrame += 1
      frames.set(nextFrame, callback)
      return nextFrame
    })
  )
  vi.stubGlobal(
    'cancelAnimationFrame',
    vi.fn((handle: number) => {
      frames.delete(handle)
    })
  )
})

afterEach(() => {
  owners.forEach((app) => app.dispose())
  owners.length = 0
  expect(frames.size).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('bind', () => {
  it('runs immediately and shares one RAF across subscriptions', () => {
    const app = owner()
    const callback = vi.fn()
    let value = 0
    const stop = app.bind(() => value, callback)

    app.bind('other')
    expect(callback).toHaveBeenCalledExactlyOnceWith(0)
    expect(frames.size).toBe(1)
    frame()
    expect(callback).toHaveBeenCalledTimes(1)
    value = 1
    frame()
    expect(callback).toHaveBeenLastCalledWith(1)
    stop()
    value = 2
    frame()
    expect(callback).toHaveBeenCalledTimes(2)
  })

  it('detects nested mutations, replacement, array holes and cyclic data', () => {
    const app = owner()
    const callback = vi.fn()
    const data = { nested: { count: 1 }, rows: [1, 2] }
    let current = data
    const cyclic: { value: number; self?: object } = { value: 1 }
    const cyclicUpdate = vi.fn()

    cyclic.self = cyclic
    app.bind(() => current, callback)
    app.bind(cyclic, cyclicUpdate)
    data.nested.count = 2
    frame()
    expect(callback).toHaveBeenCalledTimes(2)
    current = { nested: { count: 2 }, rows: [1, 2] }
    frame()
    expect(callback).toHaveBeenCalledTimes(3)
    delete current.rows[1]
    cyclic.value = 2
    frame()
    expect(callback).toHaveBeenCalledTimes(4)
    expect(cyclicUpdate).toHaveBeenCalledTimes(2)
    frame()
    expect(cyclicUpdate).toHaveBeenCalledTimes(2)
  })

  it('skips hidden links in default comparisons and custom snapshots', () => {
    const app = owner()
    const callback = vi.fn()
    const update = vi.fn()
    const row = { stats: { count: 1 } }
    const { stats } = row
    const readCollection = vi.fn(() => ({ rows: [row] }))
    const compare = vi.fn((previous: typeof row, current: typeof row) => {
      return previous.stats.count === current.stats.count
    })

    Object.defineProperty(row, 'collection', { get: readCollection })
    Object.defineProperty(stats, 'collection', { get: readCollection })
    app.bind(row, callback)
    app.bind(row, update, { compare })

    frame()
    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback.mock.calls[0][0]).toBe(row)
    expect(update).toHaveBeenCalledTimes(1)
    expect(update.mock.calls[0][0]).toBe(row)
    expect(Object.hasOwn(compare.mock.calls[0][0], 'collection')).toBe(false)
    stats.count = 2
    frame()
    expect(callback).toHaveBeenCalledTimes(2)
    expect(update).toHaveBeenCalledTimes(2)
    expect(readCollection).not.toHaveBeenCalled()
  })

  it('tracks a row slot with nested dates and passes the live row', () => {
    const app = owner()
    const rows = [{ nested: { count: 1, date: new Date(0) } }]
    const callback = vi.fn()

    app.bind(() => rows[0], callback, { latency: 100 })
    expect(callback).toHaveBeenLastCalledWith(rows[0])
    expect(callback.mock.calls[0][0]).toBe(rows[0])
    rows[0].nested.count = 2
    vi.advanceTimersByTime(100)
    expect(callback).toHaveBeenCalledTimes(2)
    rows[0].nested.date.setTime(1)
    vi.advanceTimersByTime(100)
    expect(callback).toHaveBeenCalledTimes(3)
    rows[0].nested.date = new Date(1)
    vi.advanceTimersByTime(100)
    expect(callback).toHaveBeenCalledTimes(3)
    rows[0] = { nested: { count: 2, date: new Date(1) } }
    vi.advanceTimersByTime(100)
    expect(callback).toHaveBeenCalledTimes(4)
    expect(callback.mock.calls[3][0]).toBe(rows[0])
  })

  it('uses Objwalk semantics for invalid dates and custom snapshots', () => {
    const app = owner()
    const callback = vi.fn()
    const row = { date: new Date(NaN) }
    const current = { date: new Date(0) }
    const compare = vi.fn((previous: typeof current, value: typeof current) => {
      return previous.date.getTime() === value.date.getTime()
    })
    const update = vi.fn()

    app.bind(row, callback)
    app.bind(current, update, { compare })
    frame()
    expect(callback).toHaveBeenCalledTimes(2)
    expect(update).toHaveBeenCalledTimes(1)
    current.date.setTime(1)
    frame()
    expect(update).toHaveBeenCalledTimes(2)
    expect(compare.mock.calls[1][0].date.getTime()).toBe(0)
  })

  it('supports identity and custom comparisons against independent snapshots', () => {
    const app = owner()
    let current = { count: 1, ignored: 0 }
    const identity = vi.fn()
    const custom = vi.fn()

    app.bind(() => current, identity, { compare: 'identity' })
    app.bind(() => current, custom, {
      compare: (previous, value) => previous.count === value.count,
    })
    current.ignored = 1
    frame()
    expect(custom).toHaveBeenCalledTimes(1)
    current.count = 2
    frame()
    expect(custom).toHaveBeenCalledTimes(2)
    expect(identity).toHaveBeenCalledTimes(1)
    current = { ...current }
    frame()
    expect(identity).toHaveBeenCalledTimes(2)
  })

  it('clears missing content without stopping and accepts falsy values', () => {
    const app = owner()
    let current: string | null | false | undefined = 'first'
    const callback = vi.fn((value: string | null | false) => {
      app.text(String(value))
    })

    app.bind(() => current, callback)
    current = undefined
    frame()
    expect(app.node.textContent).toBe('')
    expect(callback).toHaveBeenCalledTimes(1)
    current = ''
    frame()
    current = null
    frame()
    current = false
    frame()
    expect(callback).toHaveBeenCalledTimes(4)
    expect(app.node.textContent).toBe('false')
  })

  it('disposes the owner and all subscriptions when a value disappears', () => {
    const app = owner()
    const callback = vi.fn()
    let value: number | undefined = 1

    document.body.append(app.node)
    app.bind(() => value, callback, { missing: 'dispose' })
    app.bind(1)
    value = undefined
    frame()
    expect(app.connected).toBe(false)
    expect(frames.size).toBe(0)
    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('handles an initially missing value with an omitted callback', () => {
    const app = owner()

    document.body.append(app.node)
    app.bind(undefined, undefined, { missing: 'dispose' })
    expect(app.connected).toBe(false)
    expect(frames.size).toBe(0)
  })

  it('checks on recursive timeouts only when latency is provided', () => {
    const app = owner()
    const read = vi.fn(() => 'value')

    app.bind(read, undefined, { latency: 100 })
    expect(read).toHaveBeenCalledTimes(1)
    expect(frames.size).toBe(0)
    vi.advanceTimersByTime(99)
    expect(read).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(101)
    expect(read).toHaveBeenCalledTimes(3)
    app.clear()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('preserves binding on content replacement and stops it on clear', () => {
    const app = owner()
    const read = vi.fn(() => 1)

    app.bind(read)
    app.content('new')
    frame()
    expect(read).toHaveBeenCalledTimes(2)
    app.clear()
    expect(frames.size).toBe(0)
  })

  it('cleans externally removed descendants but preserves synchronous moves', async () => {
    const root = owner()
    const child = owner()
    const read = vi.fn(() => 1)
    const stopWatching = watch(document.body)

    document.body.append(root.node)
    child.bind(read)
    root.append(child)
    root.content()
    root.append(child)
    await Promise.resolve()
    frame()
    expect(read).toHaveBeenCalledTimes(2)
    root.node.remove()
    await Promise.resolve()
    expect(frames.size).toBe(0)
    stopWatching()
  })

  it('supports SVG and stops when the callback clears its owner', () => {
    const app = svg('text')

    owners.push(app)
    app.bind('hello', (value) => {
      app.text(value)
      app.clear()
    })
    expect(frames.size).toBe(0)
  })

  it('isolates polling errors and rejects invalid latency', () => {
    const app = owner()
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const callback = vi.fn()
    let fail = false

    app.bind(() => {
      if (fail) {
        throw new Error('read failed')
      }
      return 1
    })
    app.bind(() => fail, callback)
    fail = true
    frame()
    expect(log).toHaveBeenCalledOnce()
    expect(callback).toHaveBeenLastCalledWith(true)
    expect(() => app.bind(1, undefined, { latency: -1 })).toThrow(RangeError)
    expect(() => app.bind(1, undefined, { latency: NaN })).toThrow(RangeError)
  })

  it('releases registration after an initial callback or scheduler error', () => {
    const app = owner()

    expect(() =>
      app.bind(1, () => {
        throw new Error('initial')
      })
    ).toThrow('initial')
    vi.mocked(requestAnimationFrame).mockImplementationOnce(() => {
      throw new Error('scheduler')
    })
    expect(() => app.bind(1)).toThrow('scheduler')
    app.bind(2)
    expect(frames.size).toBe(1)
    app.clear()
    expect(frames.size).toBe(0)
  })

  it('keeps a single frame when a callback creates another binding', () => {
    const app = owner()
    let value = 0

    app.bind(
      () => value,
      (current) => {
        if (current === 1) {
          app.bind(2)
        }
      }
    )
    value = 1
    frame()
    expect(frames.size).toBe(1)
  })
})
