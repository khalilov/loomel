import { describe, expectTypeOf, it, beforeEach } from 'vitest'
import { JSDOM } from 'jsdom'
import { html } from '../src/html'
import { svg } from '../src/svg'
import { type App, type FindOptions } from '../src/types'

const setupDom = () => {
  const dom = new JSDOM('<!DOCTYPE html><body></body>')
  Object.assign(globalThis, {
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    SVGElement: dom.window.SVGElement,
    Node: dom.window.Node,
  })
}

describe('types', () => {
  beforeEach(() => {
    setupDom()
  })

  it('html returns App<HTMLButtonElement>', () => {
    const button = html('button')

    expectTypeOf(button.node).toEqualTypeOf<HTMLButtonElement>()
    expectTypeOf(button.parent).toEqualTypeOf<App<HTMLElement> | App<SVGElement> | null>()
    expectTypeOf(button.connected).toEqualTypeOf<boolean>()
  })

  it('infers bind values, options, and unsubscribe without explicit generics', () => {
    const button = html('button')
    const source = (): { count: number } | undefined => ({ count: 1 })
    const stop = button.bind(
      source,
      (value) => {
        expectTypeOf(value).toEqualTypeOf<{ count: number }>()
      },
      {
        latency: 100,
        compare: (previous, current) => {
          expectTypeOf(previous).toEqualTypeOf<{ count: number } | undefined>()
          expectTypeOf(current).toEqualTypeOf<{ count: number } | undefined>()
          return Object.is(previous, current)
        },
      }
    )

    expectTypeOf(stop).toEqualTypeOf<() => void>()
    stop()
  })

  it('svg returns App<SVGSVGElement>', () => {
    expectTypeOf(svg('svg').node).toEqualTypeOf<SVGSVGElement>()
  })

  it('svg returns App<SVGPathElement>', () => {
    expectTypeOf(svg('path').node).toEqualTypeOf<SVGPathElement>()
  })

  it('.on returns an unsubscribe function', () => {
    const btn = html('button')
    const off = btn.on('click', () => {})
    expectTypeOf(off).toEqualTypeOf<() => void>()
  })

  it('.find returns one App or an array with all: true', () => {
    const el = html('div')

    expectTypeOf(el.find('span')).toEqualTypeOf<App<HTMLElement> | App<SVGElement> | null>()
    expectTypeOf(el.find('span', {})).toEqualTypeOf<App<HTMLElement> | App<SVGElement> | null>()
    expectTypeOf(el.find('span', { all: false })).toEqualTypeOf<App<HTMLElement> | App<SVGElement> | null>()
    expectTypeOf(el.find('span', { all: true })).toEqualTypeOf<Array<App<HTMLElement> | App<SVGElement>>>()
  })

  it('.find returns a union when all is a runtime boolean', () => {
    const el = html('div')
    const options: FindOptions = { all: true }

    expectTypeOf(el.find('span', options)).toEqualTypeOf<
      App<HTMLElement> | App<SVGElement> | null | Array<App<HTMLElement> | App<SVGElement>>
    >()
  })

  it('Child accepts any App and structural App-likes', () => {
    const container = html('div')
    const app: App<HTMLElement> = html('button')
    const like: { node: Node } = { node: app.node }

    expectTypeOf(container.content([app, like, null, false, 'x', 1])).toEqualTypeOf<typeof container>()
  })

  it('Child accepts undefined', () => {
    const container = html('div')

    expectTypeOf(container.append(undefined)).toEqualTypeOf<typeof container>()
    expectTypeOf(container.content([html('span'), undefined])).toEqualTypeOf<typeof container>()
  })

  it('.content takes one child or an array and chains', () => {
    const el = html('div')

    expectTypeOf(el.content()).toEqualTypeOf<typeof el>()
    expectTypeOf(el.content('x')).toEqualTypeOf<typeof el>()
    expectTypeOf(el.content([html('span'), null, 0])).toEqualTypeOf<typeof el>()
  })

  it('.text accepts nullish values and .attr/.toggle chain', () => {
    const el = html('div')

    expectTypeOf(el.text()).toEqualTypeOf<typeof el>()
    expectTypeOf(el.text(null)).toEqualTypeOf<typeof el>()
    expectTypeOf(el.attr('role', 'status')).toEqualTypeOf<typeof el>()
    expectTypeOf(el.attr('aria-level', 2)).toEqualTypeOf<typeof el>()
    expectTypeOf(el.attr('role', null)).toEqualTypeOf<typeof el>()
    expectTypeOf(el.toggle('hidden')).toEqualTypeOf<typeof el>()
    expectTypeOf(el.toggle('hidden', true)).toEqualTypeOf<typeof el>()
    // @ts-expect-error boolean attributes belong to toggle()
    el.attr('disabled', true)
  })

  it('.text and .on options preserve their contracts', () => {
    const el = html('button')

    expectTypeOf(el.text(42)).toEqualTypeOf<typeof el>()
    expectTypeOf(el.on('click', () => {}, { once: true })).toEqualTypeOf<() => void>()
  })

  it('.data supports getters and chainable setters', () => {
    const el = html('div')

    expectTypeOf(el.data()).toEqualTypeOf<DOMStringMap>()
    expectTypeOf(el.data('buildingReady')).toEqualTypeOf<string | undefined>()
    expectTypeOf(el.data('buildingReady', true)).toEqualTypeOf<typeof el>()
    expectTypeOf(el.data({ buildingId: 42, buildingReady: null })).toEqualTypeOf<typeof el>()
  })

  it('.style accepts CSS properties with numeric values and chains', () => {
    const el = html('div')
    expectTypeOf(el.style({ width: 10, opacity: 1, '--gap': '2rem' })).toEqualTypeOf<typeof el>()
  })

  it('.style rejects unknown CSS properties', () => {
    const el = html('div')
    // @ts-expect-error unknown CSS property
    el.style({ notARealProperty: 'x' })
  })

  it('.on handler receives the correct event type', () => {
    const btn = html('button')
    btn.on('click', (e) => {
      expectTypeOf(e).toMatchTypeOf<Event>()
    })
  })

  it('.on config handlers are typed', () => {
    const input = html('input', {
      on: {
        input: (e) => {
          expectTypeOf(e).toMatchTypeOf<Event>()
        },
      },
    })
    expectTypeOf(input).toBeObject()
  })
})
