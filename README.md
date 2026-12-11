# loomel

Create and update native HTML and SVG elements with TypeScript. `html()` and
`svg()` return a chainable `App` around the element.

**less 2 kB gzipped** for the complete ESM build. Small enough to need a magnifying
glass in the bundle analyzer, light enough to fly through lousy mobile data.

> 🤖 Coding agent? Load the [loomel skill](https://github.com/khalilov/loomel/blob/main/skills/loomel/SKILL.md).
> Need every edge case? Open the [full specification](https://github.com/khalilov/loomel/blob/main/SPEC.md).

## Install

```sh
npm install loomel
```

## Create

```ts
import { html, watch } from 'loomel'

let value = 0

const increment = html('button').set({ type: 'button' }).text('Increment')
const counter = html('section')
  .set({ className: 'counter' })
  .content([
    html('strong').set({ className: 'value' }).text(value),
    increment,
  ])

increment.on('click', () => counter.find('.value')?.text(++value))
```
Or register the listener while building the nested element.

```ts
let value = 0

const counter = html('section')
  .set({ className: 'counter' })
  .content([
    html('strong').set({ className: 'value' }).text(value),
    html('button', {
      on: { click: () => counter.find('.value')?.text(++value) },
    })
      .set({ type: 'button' })
      .text('Increment'),
  ])

```
Then simple add your element
```ts
document.body.append(counter.node)

watch(document.body) // clean up listeners and bindings on removed descendants
```


HTML props are typed by tag. Children accept native elements, `App` instances,
strings, numbers, nested arrays, `null`, `undefined`, and `false`.

## Render a list and attach commands

```ts
type Item = { key: string; label: string; command?: string }

const list = html('ul')

const renderItems = (items: Item[]) => {
  list.content(
    items.map(({ key, label, command }) =>
      html('li').content(
        html('button').set({ type: 'button' }).data({ key, command }).text(label),
      ),
    ),
  )
}

renderItems([
  { key: 'settings', label: 'Settings', command: 'open' },
  { key: 'preview', label: 'Preview' },
])
```

An optional command can go straight into `.data({ key, command })`. A value of
`undefined` leaves that field untouched, so a new button gets no attribute for
it. Use `null` to remove an existing attribute. `content()` replaces the list's
children and keeps listeners registered on the list itself.

## SVG

```ts
import { svg } from 'loomel'

const icon = svg('svg')
  .set({ viewBox: '0 0 24 24', fill: 'none' })
  .content(
    svg('path').set({ d: 'M12 2v20M2 12h20', stroke: 'currentColor', 'stroke-width': 2 }),
  )
```

`html()` writes properties; `svg()` writes attributes through `setAttribute`.
Both use the same chainable `App` API.

## Bind data to an element

Observe the whole state object with deep comparison:

```ts
const state = { title: 'Ready' }
const label = html('span')

label.bind(state, ({ title }) => {
  label.text(title)
})
```

To observe only `state.title`, pass a getter. Set `latency` to check every
100 ms instead of using the shared RAF loop:

```ts
const state = { title: 'Ready' }
const label = html('span')
const stop = label.bind(
  () => state.title,
  (title) => {
    label.text(title)
  },
  { latency: 100 }
)

watch(document.body)
document.body.append(label.node)
state.title = 'Updated'
// label updates on the next check
// stop() stops only this binding
```

`bind` runs immediately, then on changes. By default it compares plain objects
and arrays deeply using Objwalk snapshots, supporting nested Date values.
Root reference replacement also triggers an update; use `compare: 'identity'` for reference
comparison. Omit `latency` to share a RAF loop. It returns an unsubscribe
function; `clear()`, `dispose()`, and removals observed by `watch(root)` also stop
bindings.

A direct source retains its value; use a getter to follow object replacement.
The callback is optional. Only `undefined` means missing: `missing: 'clear'`
(default) clears children and keeps polling; `missing: 'dispose'` removes the
owner and stops its subscriptions.

See [the full contract](SPEC.md#bindsource-callback-options).

## Events and lifecycle

```ts
const off = counter.on('click', handleClick, { passive: true })

counter.parent // current parent as a new App wrapper, or null; compare .node
counter.connected // true while attached to the document
off() // remove this listener
counter.content() // replace children only; keep listeners and bindings
counter.clear() // stop listeners and bindings, remove children; keep the element
counter.dispose() // stop listeners and bindings, remove the element
```

`watch(root)` automatically stops DOM listeners and bindings on removed
descendants, including those removed by content replacement. Its returned
function stops observation; it does not stop existing bindings. Use `app.node` when
direct DOM access is needed.

## Development

```sh
npm test
npm run typecheck
npm run build
npm run pack:check
```

## Agent skill

The package ships a `SKILL.md` skill in `skills/loomel/`. Point your agent at it —
symlink the **folder**, not the `SKILL.md` file.

| Tool | Location | Install |
| --- | --- | --- |
| opencode | `opencode.json` → `skills.paths` | config |
| Claude Code | `~/.claude/skills/` (personal) or `.claude/skills/` (project) | symlink |
| Codex | `~/.agents/skills/` (user) or `.agents/skills/` (repo) | symlink |

opencode — add the packaged path to `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "skills": { "paths": ["node_modules/loomel/skills"] }
}
```

Claude Code and Codex — symlink the folder (`.agents/skills` also serves other
Agent Skills clients):

```sh
ln -sfn "$PWD/node_modules/loomel/skills/loomel" ~/.agents/skills/loomel
ln -sfn "$PWD/node_modules/loomel/skills/loomel" ~/.claude/skills/loomel
```

Restart opencode and Codex after installing; Claude Code picks up new skills
after a restart too, then watches them live. Re-run the symlink if you reinstall
the package.

