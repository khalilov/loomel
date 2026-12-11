# loomel

Создание HTML и SVG без JSX и шаблонов. `html()` и `svg()` возвращают
компактную `App`-обёртку с цепочками обновлений. Всё как в лучших домах Парижа и Лондона: автокомплит на месте, DOM под рукой и
никаких навязанных фреймворков, танцев с компонентным API и JSX ради одного
несчастного `<div>`.

**2.1 kB gzipped** за всю ESM-сборку. В bundle analyzer придётся искать с лупой,
зато даже на херовом интернете загрузится раньше, чем ты успеешь моргнуть.

> 🤖 Вы coding agent? Подключите [скилл loomel](https://github.com/khalilov/loomel/blob/main/skills/loomel/SKILL.md).
> Нужны все нюансы? Откройте [полную спецификацию](https://github.com/khalilov/loomel/blob/main/SPEC-RU.md).

## Установка

```sh
npm install loomel
```

## Создание

```ts
import { html, watch } from 'loomel'

let value = 0

const counter = html('section', {
  props: { className: 'counter' },
  children: [
    html('strong', { props: { className: 'value' } }).text(value),
    html('button', {
      props: { type: 'button' },
      on: { click: () => counter.find('.value')?.text(++value) },
      children: ['Увеличить'],
    }),
  ],
})

document.body.append(counter.node)
watch(document.body)
```

HTML props типизированы по тегу. Дети принимают нативные элементы,
`App`, строки, числа, вложенные массивы, `null`, `undefined` и `false`.

## Обновление и цепочки

```ts
counter
  .set({ className: 'counter active', hidden: false })
  .style({ width: 240, opacity: 0.9 })
  .data('counterId', 42)
  .data({ ready: true, obsolete: null })

counter.find('.value')?.style({ color: 'tomato' }).text(value)
```

- `set()` обновляет HTML-свойства или SVG-атрибуты.
- `style()` мержит стили. Числа становятся `px`, кроме нуля и unitless-свойств.
- `text()` заменяет текст элемента; `null` или отсутствие аргумента очищает его.
- `attr()` записывает один атрибут; `null` удаляет его.
- `toggle()` переключает boolean-атрибут или задаёт его через `force`.
- `data()` читает и обновляет `dataset`; `null` удаляет ключ.

```ts
counter.data() // живой DOMStringMap
counter.data('counterId') // "42"
counter.data('counterId', 43) // chainable setter
```

## Поиск потомков

```ts
const valueNode = counter.find('.value')
const buttons = counter.find('button', { all: true })

valueNode?.text('Ready')
buttons.forEach((button) => button.data('ready', true))
```

`find()` возвращает `null`, если ничего не найдено, поэтому используйте optional
chaining. Передайте `{ all: true }`, чтобы получить массив (пустой при отсутствии
совпадений). Оба режима оборачивают найденные HTML- и SVG-элементы в `App`.
`findAll()` работает как устаревший алиас.

## SVG

```ts
import { svg } from 'loomel'

const icon = svg('svg', {
  props: { viewBox: '0 0 24 24', fill: 'none' },
  children: [
    svg('path', {
      props: { d: 'M12 2v20M2 12h20', stroke: 'currentColor', 'stroke-width': 2 },
    }),
  ],
})
```

`html()` пишет свойства, `svg()` — атрибуты через `setAttribute`.
Оба используют одинаковый chainable API `App`.

## Привязка данных к элементу

Наблюдение за всем объектом state с глубоким сравнением:

```ts
const state = { title: 'Ready' }
const label = html('span')

label.bind(state, ({ title }) => {
  label.text(title)
})
```

Чтобы наблюдать только за `state.title`, передайте getter. `latency` задаёт
проверку каждые 100 мс вместо общего RAF-цикла:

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
// label обновится при следующей проверке
// stop() останавливает только эту привязку
```

`bind` вызывается сразу, затем при изменениях. По умолчанию сравнивает обычные
объекты и массивы через снимки Objwalk, включая вложенные Date. Замена корневой
ссылки также вызывает обновление; `compare: 'identity'` сравнивает ссылки.
Без `latency` используется общий RAF. Возвращает функцию отписки; `clear()`,
`dispose()` и удаления, замеченные `watch(root)`, также останавливают привязки.
Источник можно передать напрямую, но для отслеживания замены объекта нужен
getter. Callback необязательный. Только `undefined` означает отсутствие:
`missing: 'clear'` (по умолчанию) очищает детей и продолжает проверки;
`missing: 'dispose'` удаляет элемент и останавливает его подписки.

Подробнее — [в спецификации](SPEC-RU.md#bindsource-callback-options).

## События и lifecycle

```ts
const off = counter.on('click', handleClick, { passive: true })

counter.parent // текущий родитель как новая обёртка App либо null;
counter.connected // true, пока элемент подключён к document
off() // снять этот listener
counter.content() // заменить только детей; listeners и bind остаются
counter.clear() // снять listeners и bind, очистить детей; оставить элемент
counter.dispose() // снять listeners и bind, удалить элемент
```

`watch(root)` автоматически снимает DOM-listeners и привязки `bind` с удалённых
потомков, в том числе при замене контента. Возвращает функцию остановки наблюдения;
она не останавливает уже существующие привязки. Для прямой работы с DOM используйте
`app.node`.

## Разработка

```sh
npm test
npm run typecheck
npm run build
npm run pack:check
```

## Скилл для агентов

В пакете едет скилл `SKILL.md` в `skills/loomel/`. Подключите его к своему
агенту — линкуйте **папку**, а не сам файл `SKILL.md`.

| Инструмент | Куда класть | Как |
| --- | --- | --- |
| opencode | `opencode.json` → `skills.paths` | конфиг |
| Claude Code | `~/.claude/skills/` (личное) или `.claude/skills/` (проект) | симлинк |
| Codex | `~/.agents/skills/` (юзер) или `.agents/skills/` (репо) | симлинк |

opencode — добавьте путь пакета в `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "skills": { "paths": ["node_modules/loomel/skills"] }
}
```

Claude Code и Codex — симлинк на папку (`.agents/skills` заодно покрывает
остальные клиенты Agent Skills):

```sh
ln -sfn "$PWD/node_modules/loomel/skills/loomel" ~/.agents/skills/loomel
ln -sfn "$PWD/node_modules/loomel/skills/loomel" ~/.claude/skills/loomel
```

После установки перезапустите opencode и Codex; Claude Code тоже подхватывает
новые скиллы после рестарта, дальше следит за изменениями сам. При переустановке
пакета симлинк нужно создать заново.

