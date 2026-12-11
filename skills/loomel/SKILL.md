---
name: loomel
description: Use when building, editing, or reviewing HTML or SVG rendered with the loomel package, including its App wrappers, dataset updates, DOM events, and listener cleanup.
---

# Loomel

Use Loomel for native DOM creation and updates. Import `html`, `svg`, and `watch`
by name from `loomel`. Use the existing `App` API where it covers the operation
and `app.node` for native operations outside that API.

## Build and update DOM

Prefer building HTML with `html(tag)` and chaining `.set()`, `.data()`,
`.attr()`, and `.content()` as needed. Prettier formats longer chains as
separate steps, so properties, data attributes, other attributes, and content
are easier to scan. Use the factory config form where it reads more clearly.

```ts
const button = html('button')
  .set({ type: 'button' })
  .data({ command, key })
  .attr('aria-label', label)
  .content(icon)
```

- Use `.set()` for typed HTML properties and `.attr()` for other attributes.
  SVG props write attributes with dedicated handling for style, dataset,
  text content, and class.
- Pass rendered arrays directly to `.content()`. Conditional children can
  be `null`, `undefined`, or `false`.
- Use camelCase keys with `.data()`. For an optional command, write
  `.data({ command, key })`. On versions that accept optional values in the
  object overload, `undefined` leaves an attribute untouched and `null`
  removes it. Check the installed contract when working on an older version.
  Use `props.dataset` for concrete string values.
- Use `find(selector)` for one wrapped match and
  `find(selector, { all: true })` for all matches. Handle `null` in the single
  result. Prefer these methods over legacy `query`, `queryAll`, and `findAll`.
- Use the read-only `app.parent` getter for the current HTML/SVG parent as an
  `App` wrapper, or `null` when absent (also for DocumentFragment/ShadowRoot).
  Compare `app.parent?.node === container.node`, not wrapper identity: each read
  creates a new wrapper with its own subscriptions. The getter reads the live DOM.
- Use native controls and CSS for semantics and layout. Keep application
  routing in the caller's existing event system.

## Bind data to an element

Use `app.bind(source, callback?, options?)` for polling-based DOM updates. It
returns an unsubscribe function, not the `App`, and runs immediately for a
non-undefined value. The callback is optional and receives subsequent changes.

```ts
label.bind(
  () => state.title,
  (title) => { label.text(title) },
  { latency: 100 },
)
```

- Use a getter to follow replacement of a property, array, or row by index.
  A direct object source retains the original object.
- Deep comparison uses Objwalk `clone` and `equally`: nested mutations, cycles,
  Date timestamps and RegExp are supported. Root reference replacement triggers
  updates even for equal contents. Callbacks receive the live value. Snapshots
  and comparisons traverse only own enumerable string keys. Array lengths count,
  and holes differ from indices containing `undefined`.
  Two invalid dates are unequal and trigger every poll. Class prototypes/internal
  slots, DOM, Map and Set are outside the deep contract; use identity for opaque
  values. Custom comparators receive an Objwalk snapshot as the previous value,
  return true for equality, and decide replacement semantics themselves.
- Without `latency`, bindings share a RAF loop. A finite non-negative latency
  selects a recursive timeout in milliseconds and limits getter/comparison
  frequency. Prefer it for costly object traversals. Keep updates synchronous.
- Only `undefined` means missing. `missing: 'clear'` (default) clears children
  with `content()` and keeps polling; `missing: 'dispose'` removes the owner and
  stops its subscriptions. Missing values are not passed to the callback.
  Clearing content does not remove attributes or styles.
- A binding for `() => rows[index]` updates one existing slot. The caller must
  create new slots when the array grows; disposed slots do not resume polling.

## Choose the lifecycle operation

- Use `content(children)` to replace children while preserving listeners and bindings on
  the owning wrapper. Calling `content()` clears the children.
- Use `clear()` when the wrapper should also release its listeners and bindings. Use
  `dispose()` when its element should be removed as well. These methods
  clean up the wrapper's own subscriptions. A wrapper returned by `find()`
  owns only subscriptions added through that wrapper.
- Use `watch(root)` when descendants are removed externally or replaced
  without explicit disposal. It cleans up Loomel listeners and bindings on descendants
  that remain disconnected when the observer runs. Keep the returned cleanup
  function if the observed root has its own teardown.
- Use the unsubscribe function returned by `.on()` to remove one listener.

Verify the affected DOM and event path in a browser when changing interactions.
For overloads and edge cases, read `node_modules/loomel/SPEC.md` for the installed
version. If it is unavailable, see the [repository specification](https://github.com/khalilov/loomel/blob/main/SPEC.md).
