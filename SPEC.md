# SPEC — loomel

## Purpose

`loomel` creates and updates typed HTML and SVG elements without JSX or
templates. Its single runtime abstraction is `App<T>`, a chainable wrapper that
owns one native element and its registered event subscriptions.

## Core contracts

- `html()` creates an element with `document.createElement` and applies properties.
- `svg()` creates an element with `document.createElementNS` and applies attributes.
- Mutating `App` methods return the same instance.
- `app.node` is the escape hatch for native DOM operations.
- HTML and SVG may be nested wherever the DOM permits it.
- Runtime validation is limited to untyped boundaries; TypeScript owns typed input.

## Public types

```ts
interface App<T extends Element = Element> {
  node: T
  readonly parent: App<HTMLElement> | App<SVGElement> | null
  readonly connected: boolean
  set(props: SetProps<T>): App<T>
  style(props: StyleProps): App<T>
  text(value?: string | number | null): App<T>
  attr(name: string, value: string | number | null): App<T>
  toggle(name: string, force?: boolean): App<T>
  data(): DOMStringMap
  data(key: string): string | undefined
  data(key: string, value: DataValue): App<T>
  data(values: Record<string, DataValue | undefined>): App<T>
  append(...children: Child[]): App<T>
  prepend(...children: Child[]): App<T>
  content(child?: Child | Child[]): App<T>
  /** @deprecated Use `content()` instead. */
  replace(...children: Child[]): App<T>
  bind<Value>(
    source: Value | (() => Value),
    callback?: (value: Exclude<Value, undefined>) => void,
    options?: BindOptions<Value>
  ): () => void
  clear(): App<T>
  on<K extends keyof GlobalEventHandlersEventMap>(
    type: K,
    handler: (event: GlobalEventHandlersEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): () => void
  query(sel: string): Element | null
  queryAll(sel: string): NodeListOf<Element>
  find(sel: string): App<HTMLElement> | App<SVGElement> | null
  find(sel: string, options: { all: true }): Array<App<HTMLElement> | App<SVGElement>>
  find(sel: string, options: { all?: false }): App<HTMLElement> | App<SVGElement> | null
  find(
    sel: string,
    options?: FindOptions,
  ): App<HTMLElement> | App<SVGElement> | null | Array<App<HTMLElement> | App<SVGElement>>
  /** @deprecated Use `find(sel, { all: true })` instead. */
  findAll(sel: string): Array<App<HTMLElement> | App<SVGElement>>
  dispose(): void
}

interface BindOptions<Value> {
  compare?: 'identity' | 'deep' | ((previous: Value, current: Value) => boolean)
  missing?: 'clear' | 'dispose'
  latency?: number
}

interface FindOptions {
  all?: boolean
}

type Child = Element | { readonly node: Node } | string | number | null | undefined | false | Child[]
type DataValue = string | number | boolean | null
type SetProps<T extends Element> = T extends HTMLElement ? Partial<T> : SvgAttributes

type StyleProps = Partial<{
  [K in keyof CSSStyleDeclaration as CSSStyleDeclaration[K] extends string ? K : never]: string | number
}> & Partial<Record<`--${string}`, string>>

interface SvgAttributes {
  style?: StyleProps
  dataset?: Record<string, string>
  [attr: string]: string | number | StyleProps | Record<string, string> | undefined
}

interface HtmlElementConfig<Tag extends keyof HTMLElementTagNameMap> {
  props?: Partial<HTMLElementTagNameMap[Tag]>
  on?: { [K in keyof GlobalEventHandlersEventMap]?: (event: GlobalEventHandlersEventMap[K]) => void }
  children?: Child | Child[]
}

interface SvgElementConfig {
  props?: SvgAttributes
  on?: { [K in keyof GlobalEventHandlersEventMap]?: (event: GlobalEventHandlersEventMap[K]) => void }
  children?: Child | Child[]
}
```

## Factories

### `html(tag, config?)`

Returns `App<HTMLElementTagNameMap[Tag]>`. `props` are assigned as HTML
properties. `style` and `dataset` are merged. `textContent` is stringified.

```ts
const input = html('input', {
  props: { type: 'number', value: '5', className: 'amount' },
  on: { input: (event) => console.log(event.type) },
})
```

### `svg(tag, config?)`

Returns `App<SVGElementTagNameMap[Tag]>`. Props are written with
`setAttribute`; `style`, `dataset`, `textContent`, and `className` have dedicated
handling.

```ts
const circle = svg('circle', {
  props: { cx: 12, cy: 12, r: 8, className: 'marker' },
})
```

### Dataset props

For HTML and SVG, `props.dataset` is copied into the live `DOMStringMap` using
`Object.assign`. Supply string values and camelCase keys. The browser converts
other values to strings if they reach this path. Use the object form of
[`data()`](#datavalues) for optional values or attribute removal.

## App API

### `node`

The owned native element. Use it for DOM operations outside `App`.

```ts
document.body.append(panel.node)
panel.node.focus()
```

### `parent`

Read-only getter returning a new `App<HTMLElement> | App<SVGElement>` wrapper
for the current parent element, or `null` when there is no HTML/SVG parent
(including a DocumentFragment or ShadowRoot). Reads the live DOM on every access.
Compare `.node` identities, not wrappers. Each wrapper owns only its own subscriptions.

```ts
if (panel.parent?.node !== layer.node) {
  layer.append(panel)
}
```

### `bind(source, callback?, options?)`

Polls a value or a getter and returns an idempotent unsubscribe function. The
optional callback defaults to a no-op, runs immediately for a defined initial
value, and then only when the value changes. `null`, `false`, `0`, and empty
strings are values; only `undefined` means missing. Function sources are getters.

```ts
const link = html('a')
const stop = link.bind(
  () => state.modal?.url,
  (url) => {
    link.attr('href', url)
  },
  { latency: 100, missing: 'clear' }
)
```

- `compare: 'deep'` (default) detects root reference replacement and compares
  the current value against an independent Objwalk `clone` snapshot using
  `equally`. Snapshots are taken before callbacks, initially and after changes.
  Nested mutations and cycles are supported. Callbacks receive the live value.
  Only own enumerable string keys participate at each level. Array lengths
  count, and a hole differs from an index containing `undefined`.
  Functions compare by identity. Date compares timestamps (including in-place
  mutations); equal timestamps are unchanged, but two invalid dates are unequal.
  RegExp compares source and flags. Class prototypes and internal slots are not
  preserved by snapshots; DOM, Map, Set and other opaque values are outside the
  deep binding contract. Use `identity` for those values.
- `compare: 'identity'` uses `Object.is` and retains the previous reference.
- A custom `compare(previous, current)` returns `true` for equal values. Its
  previous value is an Objwalk `clone` snapshot of own enumerable string keys
  from the last callback (or initial missing state). The comparator alone decides
  whether replacement is a change.
- A direct source retains that value. Use a getter to follow replacement of a
  property, array, or item by index. Deep mode detects structurally equal root
  replacements too.
- Without `latency`, all bindings share one `requestAnimationFrame` loop. With a
  finite non-negative `latency` in milliseconds (including zero), each binding
  uses a recursive timeout scheduled after its previous check completes. The
  setting limits getter and comparison frequency, not just callback frequency.
- `missing: 'clear'` (default) clears content with `content()` and keeps polling.
  `missing: 'dispose'` removes the owner and stops all its subscriptions.
- `content()` preserves the owner's bindings. `clear()` and `dispose()` stop
  them. `watch(root)` is still required to clean bindings on externally removed
  descendants. Bindings may be created before insertion into the document.
- An initial getter/comparison/callback error stops the binding and is rethrown.
  A polling error stops only that binding and is reported through `console.error`.

#### Object mutations and rows by index

```ts
const state = { title: 'Ready', details: { count: 1 } }
const label = html('span')

label.bind(state, ({ title, details: { count } }) => {
  label.text(`${title}: ${count}`)
})
state.details.count += 1 // deep mode detects the nested mutation
```

```ts
const state = { rows: [{ title: 'First' }] }
const index = 0
const tile = html('li')

// Choose latency=100 to traverse objects less often.
tile.bind(
  () => state.rows[index],
  ({ title }) => { tile.text(title) },
  { latency: 100, missing: 'dispose' },
)
```

The getter reads the current row at the index, including replacements and shifts
when earlier rows are removed. A disposed row does not resume polling if its
data returns. `bind` does not create new rows when an array grows; the caller
owns that operation.

With `missing: 'clear'`, only children are removed: the owner's attributes,
styles, and DOM listeners remain. The callback never receives `undefined`.
To remove an attribute when a field is missing, return `null` from the getter
and handle it in the callback.

Deep comparison traverses the observed data on every check; use `latency` to
reduce traversal frequency. Keep updates synchronous: `bind` neither awaits nor
cancels Promises, so asynchronous renders can overlap.

### `connected`

Returns whether the owned element is connected to a document.

```ts
panel.connected // same state as panel.node.isConnected
```

### `set(props)`

Updates HTML properties or SVG attributes in place and returns the same `App`.
Omitted fields are untouched. `set({ textContent })` remains supported.

```ts
input.set({ value: '10', disabled: true })
circle.set({ r: 10, fill: 'tomato' })
title.set({ textContent: 'Updated' })
```

### `style(props)`

Merges inline styles and returns the same `App`. Strings are preserved. Numeric
values receive `px`, except zero and unitless properties. CSS custom properties
accept strings.

```ts
panel.style({ width: 320, opacity: 0.8, '--gap': '1rem' })
```

### `text(value?)`

Replaces `textContent` with `String(value)` and returns the same `App`. Nullish
`value` (`undefined` or `null`, including no argument) clears the text instead of
writing `"undefined"` or `"null"`. Existing children are removed by native
`textContent` behavior; subscriptions on the `App` itself remain registered.

```ts
label.text('Ready')
counter.text(42)
label.text(null) // clears text
```

### `attr(name, value)`

Writes one HTML or SVG attribute through `setAttribute` and returns the same
`App`. `null` removes the attribute. Use this for attributes that `set()` does not
cover as HTML properties, such as `role`, `aria-*`, and `data-*`.

```ts
panel.attr('role', 'status').attr('aria-live', 'polite')
panel.attr('aria-hidden', null) // removes the attribute
```

### `toggle(name, force?)`

Toggles a boolean attribute through `toggleAttribute` and returns the same `App`.
`force: true` adds the attribute, `force: false` removes it, and an omitted
`force` flips it.

```ts
input.toggle('disabled')
input.toggle('hidden', true)
```

### `data()`

Returns the element's live `DOMStringMap`.

```ts
const dataset = panel.data()
```

### `data(key)`

Returns a dataset value or `undefined`. Keys use dataset camelCase, not
`data-kebab-case`.

```ts
const buildingId = panel.data('buildingId')
```

### `data(key, value)`

Sets one dataset value and returns the same `App`. Numbers and booleans are
stringified; `null` deletes the key.

```ts
panel.data('buildingId', 42).data('ready', true)
panel.data('obsolete', null)
```

### `data(values)`

Updates multiple dataset values and returns the same `App`. An `undefined`
value leaves the corresponding key unchanged. A `null` value deletes it.
Numbers and booleans are stringified.

```ts
panel.data({ buildingId: 42, ready: true, obsolete: null, command: undefined })
```

### `append(...children)`

Appends resolved children and returns the same `App`.

```ts
list.append(html('li').text('A'), 'tail', 0)
```

### `prepend(...children)`

Prepends resolved children and returns the same `App`.

```ts
list.prepend(html('li').text('First'))
```

### `content(child?)`

Replaces all children through `replaceChildren` and returns the same `App`.
Accepts one `Child` or an array. Omitted or `undefined` `child` clears children.
Subscriptions registered on this `App` are untouched; use `clear()` to drop them.

```ts
list.content(items.map((item) => html('li').text(item)))
panel.content(html('p').text('Empty'))
panel.content() // children only; subscriptions stay
```

### `replace(...children)`

Deprecated alias for `content(children)`. Replaces all children through
`replaceChildren` and returns the same `App`. Emits a `console.warn` once per
process; `@deprecated` also strikes it through in editors.

```ts
list.replace(...items.map((item) => html('li').text(item)))
```

### `clear()`

Runs every unsubscribe callback registered by this `App`, clears that registry,
removes all children, and returns the same `App`. The owned element stays in the
DOM.

```ts
panel.clear().append(html('p').text('Reset'))
```

### `on(type, handler, options?)`

Registers a typed DOM listener, stores its cleanup callback, and returns that
callback. Native boolean and `AddEventListenerOptions` forms are supported.

```ts
const off = button.on('click', handleClick, { once: true })
off()
```

### `find(selector, options?)`

Wraps the first matching HTML or SVG descendant and returns `null` when nothing
matches. The returned `App` uses HTML property or SVG attribute behavior based on
the matched element. With `{ all: true }` it wraps every match and returns an
array, empty when nothing matches. `{ all: false }` and `{}` keep the
single-result behavior.

```ts
panel.find('.status')?.style({ opacity: 1 }).text('Ready')
panel.find('[data-ready]', { all: true }).forEach((item) => item.data('seen', true))
```

When `all` is a runtime `boolean` instead of a literal, the result is the union
`App | App[] | null`; narrow it before use.

### `findAll(selector)`

Deprecated alias for `find(selector, { all: true })`. Wraps every matching HTML
and SVG descendant and returns an empty array when there are no matches. Emits a
`console.warn` once per process.

```ts
panel.findAll('[data-ready]').forEach((item) => item.data('seen', true))
```

### `dispose()`

Runs registered unsubscribe callbacks and removes the owned element from its
tree. Reattaching `node` does not restore listeners or bindings.

```ts
panel.dispose()
```

## Legacy APIs

- `create(tag, config?)` delegates to `html(tag, config?)` and emits a
  deprecation warning once per process.
- `apply(element, props)` updates an existing HTML element in place using
  the same property rules as `html()`. It returns `void`.
- `app.query(selector)` returns the native first matching descendant or
  `null`. `app.queryAll(selector)` returns a native static `NodeListOf<Element>`.
  Both delegate to the native selector methods and emit a migration warning
  once per process. Prefer `find()` when you need an `App`.

## Automatic lifecycle observation

### `watch(root)`

Observes removed descendants of a document, element, or shadow root. At the end
of each mutation batch, DOM listeners and bindings are stopped on elements
that remain disconnected. Synchronously reparented elements remain active. The returned
function stops observation without disposing apps.

```ts
const stop = watch(document.body)

container.replaceChildren()
stop()
```

## Children

`Child` values are recursively flattened. Any `App` (matched structurally by its
`node`) resolves to `node`, strings and numbers become text, and
`null`/`undefined`/`false` are skipped. Numeric zero is kept.

```ts
const list = html('ul').append([
  items.map((item) => html('li').text(item)),
  condition && html('li').text('Extra'),
])
```

## Lifecycle boundaries

- Listeners registered through `config.on` or `app.on()` and polling through
  `app.bind()` are tracked.
- `clear()` and `dispose()` do not recursively dispose child `App` wrappers.
- A wrapper returned by `find()` owns only subscriptions added through that
  wrapper.
- Reattaching a disposed element does not recreate listeners or bindings.

## Out of scope

- MathML.
- Parsing or sanitizing external SVG.
- Templates, JSX, virtual DOM, and automatic rendering.
- Implicit lifecycle observation. Call `watch(root)` to enable it.
