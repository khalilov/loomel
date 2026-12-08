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

## Choose the lifecycle operation

- Use `content(children)` to replace children while preserving listeners on
  the owning wrapper. Calling `content()` clears the children.
- Use `clear()` when the wrapper should also release its listeners. Use
  `dispose()` when its element should be removed as well. These methods
  clean up the wrapper's own subscriptions. A wrapper returned by `find()`
  owns only subscriptions added through that wrapper.
- Use `watch(root)` when descendants are removed externally or replaced
  without explicit disposal. It cleans up Loomel listeners on descendants
  that remain disconnected when the observer runs. Keep the returned cleanup
  function if the observed root has its own teardown.
- Use the unsubscribe function returned by `.on()` to remove one listener.

Verify the affected DOM and event path in a browser when changing interactions.
For overloads and edge cases, read `node_modules/loomel/SPEC.md` for the installed
version. If it is unavailable, see the [repository specification](https://github.com/khalilov/loomel/blob/main/SPEC.md).
