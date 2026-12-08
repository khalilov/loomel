import { describe, expect, it, beforeEach } from 'vitest'
import { JSDOM } from 'jsdom'

import { html } from '../src/html'

const setupDom = () => {
  const dom = new JSDOM('<!DOCTYPE html><body></body>')
  Object.assign(globalThis, {
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    SVGElement: dom.window.SVGElement,
    MutationObserver: dom.window.MutationObserver,
    Node: dom.window.Node,
  })
  return dom.window.document
}

describe('html', () => {
  beforeEach(() => {
    setupDom()
  })

  it('reads the current parent across moves and non-element roots', () => {
    const child = html('span')
    const first = html('div')
    const second = html('section')
    const fragment = document.createDocumentFragment()
    const host = html('div')
    const shadow = host.node.attachShadow({ mode: 'open' })

    expect(child.parent).toBeNull()
    first.append(child)
    expect(child.parent?.node).toBe(first.node)
    child.parent?.attr('data-parent', 'yes')
    expect(first.node.getAttribute('data-parent')).toBe('yes')
    second.append(child)
    expect(child.parent?.node).toBe(second.node)
    fragment.append(child.node)
    expect(child.parent).toBeNull()
    shadow.append(child.node)
    expect(child.parent).toBeNull()
    child.node.remove()
    expect(child.parent).toBeNull()
  })

  it('creates element with strict typed props', () => {
    const button = html('button', {
      props: { className: 'btn', textContent: 'Click', dataset: { id: '42' } },
    })
    expect(button.node.tagName).toBe('BUTTON')
    expect(button.node.className).toBe('btn')
    expect(button.node.textContent).toBe('Click')
    expect(button.node.dataset.id).toBe('42')
  })

  it('appends nested children and resolves App to node', () => {
    const outer = html('div')
    const inner = html('span', { props: { textContent: 'hi' } })
    outer.append('text-', 42, inner)
    expect(outer.node.children.length).toBe(1)
    expect(outer.node.childNodes[0].textContent).toBe('text-')
    expect(outer.node.children[0].textContent).toBe('hi')
  })

  it('prepend adds children to the beginning', () => {
    const el = html('div')
    el.append(html('span', { props: { textContent: 'b' } }))
    el.prepend(html('span', { props: { textContent: 'a' } }))
    expect(el.node.children.length).toBe(2)
    expect(el.node.textContent).toBe('ab')
  })

  it('set updates props in place', () => {
    const el = html('div', { props: { className: 'a' } })
    el.set({ className: 'b', textContent: 'x' })
    expect(el.node.className).toBe('b')
    expect(el.node.textContent).toBe('x')
  })

  it('text updates text content and chains', () => {
    const el = html('div').append(html('span'))

    expect(el.text(42)).toBe(el)
    expect(el.node.textContent).toBe('42')
    expect(el.node.children.length).toBe(0)
  })

  it('text clears on nullish values', () => {
    const el = html('div').text('x')

    expect(el.text(null)).toBe(el)
    expect(el.node.textContent).toBe('')
    el.text('y')
    expect(el.text()).toBe(el)
    expect(el.node.textContent).toBe('')
  })

  it('attr sets and removes attributes', () => {
    const el = html('div')

    expect(el.attr('role', 'status')).toBe(el)
    expect(el.node.getAttribute('role')).toBe('status')
    el.attr('data-count', 3)
    expect(el.node.getAttribute('data-count')).toBe('3')
    el.attr('role', null)
    expect(el.node.hasAttribute('role')).toBe(false)
  })

  it('toggle flips boolean attributes and respects force', () => {
    const el = html('button')

    expect(el.toggle('disabled')).toBe(el)
    expect(el.node.hasAttribute('disabled')).toBe(true)
    el.toggle('disabled')
    expect(el.node.hasAttribute('disabled')).toBe(false)
    el.toggle('disabled', true)
    expect(el.node.hasAttribute('disabled')).toBe(true)
    el.toggle('disabled', true)
    expect(el.node.hasAttribute('disabled')).toBe(true)
    el.toggle('disabled', false)
    expect(el.node.hasAttribute('disabled')).toBe(false)
  })

  it('data reads, writes, deletes and chains dataset values', () => {
    const el = html('div')

    expect(el.data()).toBe(el.node.dataset)
    expect(el.data('missing')).toBeUndefined()
    expect(el.data('buildingId', 42).data('buildingReady', true)).toBe(el)
    expect(el.data('buildingId')).toBe('42')
    expect(el.data('buildingReady')).toBe('true')
    expect(el.data({ level: 3, selected: false, buildingReady: null })).toBe(el)
    expect(el.data('level')).toBe('3')
    expect(el.data('selected')).toBe('false')
    expect(el.data('buildingReady')).toBeUndefined()
  })

  it('style merges CSS properties in place and chains', () => {
    const el = html('div')
    expect(el.style({ width: 10, opacity: 0.5, margin: 0, '--gap': '2rem' })).toBe(el)
    expect(el.node.style.width).toBe('10px')
    expect(el.node.style.opacity).toBe('0.5')
    expect(el.node.style.margin).toBe('0px')
    expect(el.node.style.getPropertyValue('--gap')).toBe('2rem')
    el.style({ height: '5px' })
    expect(el.node.style.height).toBe('5px')
    expect(el.node.style.width).toBe('10px')
  })

  it('on wires a listener and dispose removes it and the node', () => {
    const document = globalThis.document
    let count = 0
    const el = html('button')
    el.on('click', () => (count += 1))
    document.body.append(el.node)
    el.node.click()
    expect(count).toBe(1)
    el.dispose()
    expect(document.body.contains(el.node)).toBe(false)
  })

  it('on passes event listener options and keeps manual unsubscribe', () => {
    const el = html('button')
    let count = 0

    el.on('click', () => (count += 1), { once: true })
    el.node.click()
    el.node.click()
    expect(count).toBe(1)

    const off = el.on('click', () => (count += 1), { capture: true })
    off()
    el.node.click()
    expect(count).toBe(1)
  })

  it('watch cleans listeners when external code removes an App', async () => {
    const { watch } = await import('../src/lifecycle')
    const document = globalThis.document
    const button = html('button')
    const nextParent = document.createElement('div')
    let count = 0

    button.on('click', () => (count += 1))
    document.body.append(button.node, nextParent)
    expect(button.connected).toBe(true)

    const stop = watch(document.body)
    nextParent.append(button.node)
    await new Promise<void>((resolve) => queueMicrotask(resolve))
    button.node.click()
    expect(count).toBe(1)

    button.node.remove()
    await new Promise<void>((resolve) => queueMicrotask(resolve))
    button.node.click()

    expect(button.connected).toBe(false)
    expect(count).toBe(1)
    stop()
  })

  it('clear removes children and subscriptions but keeps the node', () => {
    const document = globalThis.document
    let count = 0
    const el = html('div')
    el.on('click', () => (count += 1))
    el.append(html('span', { props: { textContent: 'a' } }), html('span', { props: { textContent: 'b' } }))
    document.body.append(el.node)
    el.node.click()
    expect(count).toBe(1)
    expect(el.node.children.length).toBe(2)
    el.clear()
    expect(el.node.children.length).toBe(0)
    expect(document.body.contains(el.node)).toBe(true)
    el.node.click()
    expect(count).toBe(1)
  })

  it('find returns an App with the full API', () => {
    const el = html('div')
    el.append(html('span', { props: { className: 'a' } }))
    const found = el.find('.a')
    expect(found).not.toBeNull()
    found!.content(html('span', { props: { className: 'b', textContent: 'x' } }))
    expect(found!.node.textContent).toBe('x')
    expect(found!.node.children[0].className).toBe('b')
  })

  it('find returns null when no match', () => {
    const el = html('div')
    expect(el.find('.missing')).toBeNull()
  })

  it('find returns one App by default and an array with all: true', () => {
    const el = html('div')
    el.append(
      html('span', { props: { className: 'item' } }),
      html('span', { props: { className: 'item' } }),
    )

    expect(el.find('.item')?.node.className).toBe('item')
    const first = el.find('.item', { all: false })
    expect(Array.isArray(first)).toBe(false)
    expect(first?.node).toBe(el.node.children[0])

    const found = el.find('.item', { all: true })
    found.forEach((item) => item.style({ opacity: 0.5 }))
    expect(found.length).toBe(2)
    expect(found.every((item) => item.node.style.opacity === '0.5')).toBe(true)
    expect(el.find('.missing', { all: true })).toEqual([])
  })

  it('flattens nested Child arrays recursively', () => {
    const el = html('ul')
    const a = html('li', { props: { textContent: 'a' } })
    const b = html('li', { props: { textContent: 'b' } })
    const c = html('li', { props: { textContent: 'c' } })
    el.append(a, [b, [c]])
    expect(el.node.children.length).toBe(3)
    expect(el.node.textContent).toBe('abc')
  })

  it('drops falsy values inside nested arrays', () => {
    const el = html('ul')
    el.append([html('li', { props: { textContent: 'a' } }), null, [false, html('li', { props: { textContent: 'b' } })]])
    expect(el.node.children.length).toBe(2)
    expect(el.node.textContent).toBe('ab')
  })

  it('drops undefined children', () => {
    const el = html('ul')
    el.append(undefined, html('li', { props: { textContent: 'a' } }))
    expect(el.node.children.length).toBe(1)
    expect(el.node.textContent).toBe('a')
  })

  it('content replaces children without touching subscriptions', () => {
    let count = 0
    const el = html('div')
    el.on('click', () => (count += 1))
    el.append(html('span', { props: { textContent: 'old' } }))

    expect(el.content([html('b', { props: { textContent: 'new' } }), ' tail'])).toBe(el)
    expect(el.node.children.length).toBe(1)
    expect(el.node.textContent).toBe('new tail')

    el.content()
    expect(el.node.children.length).toBe(0)
    el.node.click()
    expect(count).toBe(1)
  })
})
