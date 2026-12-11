# SPEC — loomel

## Назначение

`loomel` создаёт и обновляет типизированные HTML- и SVG-элементы без JSX и
шаблонов. Единственная runtime-абстракция — `App<T>`: chainable-обёртка, которая
владеет одним нативным элементом и зарегистрированными подписками.

## Основные контракты

- `html()` создаёт элемент через `document.createElement` и применяет свойства.
- `svg()` создаёт элемент через `document.createElementNS` и применяет атрибуты.
- Изменяющие методы `App` возвращают тот же экземпляр.
- `app.node` оставляет прямой доступ к нативному DOM.
- HTML и SVG можно вкладывать друг в друга там, где это разрешает DOM.
- Типизированные входы не проверяются повторно в runtime.

## Публичные типы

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
  data(values: Record<string, DataValue>): App<T>
  append(...children: Child[]): App<T>
  prepend(...children: Child[]): App<T>
  content(child?: Child | Child[]): App<T>
  /** @deprecated Используйте `content()`. */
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
  /** @deprecated Используйте `find(sel, { all: true })`. */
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

type Child = Element | App<Element> | string | number | null | undefined | false | Child[]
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

## Фабрики

### `html(tag, config?)`

Возвращает `App<HTMLElementTagNameMap[Tag]>`. `props` применяются как
HTML-свойства. `style` и `dataset` мержатся, `textContent` приводится к строке.

```ts
const input = html('input', {
  props: { type: 'number', value: '5', className: 'amount' },
  on: { input: (event) => console.log(event.type) },
})
```

### `svg(tag, config?)`

Возвращает `App<SVGElementTagNameMap[Tag]>`. Props записываются через
`setAttribute`; для `style`, `dataset`, `textContent` и `className` действует
отдельная обработка.

```ts
const circle = svg('circle', {
  props: { cx: 12, cy: 12, r: 8, className: 'marker' },
})
```

## API App

### `node`

Нативный элемент, которым владеет `App`. Нужен для DOM-операций вне API.

```ts
document.body.append(panel.node)
panel.node.focus()
```

### `parent`

Геттер только для чтения: новая обёртка `App<HTMLElement> | App<SVGElement>`
текущего родительского элемента либо `null`, если HTML/SVG-родителя нет
(включая DocumentFragment и ShadowRoot). При каждом обращении читает актуальный DOM.
Сравнивайте `.node`, а не обёртки. Каждая обёртка владеет только своими подписками.

```ts
if (panel.parent?.node !== layer.node) {
  layer.append(panel)
}
```

### `bind(source, callback?, options?)`

Проверяет значение или getter и возвращает идемпотентную функцию отписки.
Необязательный callback по умолчанию пустой: вызывается сразу для определённого
начального значения, затем только при изменениях. `null`, `false`, `0` и пустая
строка — значения; только `undefined` означает отсутствие. Функция-источник
всегда трактуется как getter.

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

- `compare: 'deep'` (по умолчанию) замечает замену корневой ссылки и сравнивает
  текущее значение с независимым снимком Objwalk `clone` через `equally`.
  Снимок создаётся перед callback, первоначально и после изменений.
  Вложенные мутации и циклы поддерживаются. Callback получает исходное значение.
  На каждом уровне сравниваются только собственные перечисляемые строковые ключи.
  Учитывается длина массива. Дыра отличается от элемента со значением `undefined`.
  Функции сравниваются по ссылке. Date сравнивается по времени,
  включая изменения через `setTime()`: одинаковое время равно, два Invalid Date
  не равны. RegExp сравнивается по source и flags. Снимки не сохраняют прототипы
  классов и внутренние слоты; DOM, Map, Set и другие непрозрачные значения вне
  deep-контракта. Для них используйте `identity`.
- `compare: 'identity'` использует `Object.is` и сохраняет прежнюю ссылку.
- Свой `compare(previous, current)` возвращает `true` для равных значений.
  Предыдущее значение — снимок собственных перечисляемых строковых ключей
  с момента последнего callback (либо начального отсутствующего значения).
  Только comparator решает, считать ли замену изменением.
- Прямой источник сохраняет переданное значение. Для отслеживания замены поля,
  массива или записи по индексу передавайте getter. В deep даже структурно равная
  замена корневой ссылки считается изменением.
- Без `latency` все привязки используют общий `requestAnimationFrame`.
  С конечным неотрицательным `latency` в миллисекундах (включая ноль) каждая
  привязка использует повторный timeout после завершения предыдущей проверки.
  Ограничивается частота getter и сравнения, а не только callback.
- `missing: 'clear'` (по умолчанию) очищает контент через `content()`, сохраняя
  polling. `missing: 'dispose'` удаляет владельца и останавливает все его подписки.
- `content()` сохраняет привязки владельца, `clear()` и `dispose()` останавливают.
  Для очистки внешне удалённых потомков по-прежнему нужен `watch(root)`.
  Привязку можно создать до вставки элемента в документ.
- Начальная ошибка getter, сравнения или callback останавливает привязку и
  пробрасывается вызывающему. Ошибка при polling останавливает только эту
  привязку и выводится через `console.error`.

#### Мутации объектов и строки по индексу

```ts
const state = { title: 'Ready', details: { count: 1 } }
const label = html('span')

label.bind(state, ({ title, details: { count } }) => {
  label.text(`${title}: ${count}`)
})
state.details.count += 1 // deep заметит вложенную мутацию
```

```ts
const state = { rows: [{ title: 'First' }] }
const index = 0
const tile = html('li')

// Выбираем latency=100 для менее частого обхода объектов.
tile.bind(
  () => state.rows[index],
  ({ title }) => { tile.text(title) },
  { latency: 100, missing: 'dispose' },
)
```

Getter читает актуальную строку по индексу, поэтому замечает её замену и сдвиг
при удалении предыдущих строк. Удалённая через `dispose` строка не возобновляет
наблюдение при возвращении данных. `bind` не создаёт новые строки при росте
массива: это обязанность вызывающего кода.

При `missing: 'clear'` очищаются только дети: атрибуты, стили и DOM-listeners
владельца сохраняются. Callback с `undefined` не вызывается. Если нужно удалить
атрибут при отсутствии поля, верните из getter `null` и обработайте его в callback.

Глубокая проверка обходит наблюдаемые данные на каждом опросе; `latency` позволяет
снизить частоту обхода. Синхронный callback не следует использовать для запуска
перекрывающихся асинхронных рендеров: `bind` не ожидает Promise и не отменяет их.

### `connected`

Возвращает, подключён ли элемент к document.

```ts
panel.connected // то же состояние, что и panel.node.isConnected
```

### `set(props)`

Обновляет HTML-свойства или SVG-атрибуты на месте и возвращает тот же `App`.
Отсутствующие поля не меняются. `set({ textContent })` остаётся доступен.

```ts
input.set({ value: '10', disabled: true })
circle.set({ r: 10, fill: 'tomato' })
title.set({ textContent: 'Обновлено' })
```

### `style(props)`

Мержит inline-стили и возвращает тот же `App`. Строки сохраняются. Числа
получают `px`, кроме нуля и unitless-свойств. CSS-переменные принимают строки.

```ts
panel.style({ width: 320, opacity: 0.8, '--gap': '1rem' })
```

### `text(value?)`

Заменяет `textContent` на `String(value)` и возвращает тот же `App`. Nullish
значение (`undefined`, `null` или отсутствие аргумента) очищает текст, а не
пишет `"undefined"`/`"null"`. Нативное поведение `textContent` удаляет детей,
но подписки самого `App` сохраняются.

```ts
label.text('Готово')
counter.text(42)
label.text(null) // очищает текст
```

### `attr(name, value)`

Записывает один HTML- или SVG-атрибут через `setAttribute` и возвращает тот же
`App`. `null` удаляет атрибут. Нужен для атрибутов, которые `set()` не покрывает
как HTML-свойства: `role`, `aria-*`, `data-*`.

```ts
panel.attr('role', 'status').attr('aria-live', 'polite')
panel.attr('aria-hidden', null) // удаляет атрибут
```

### `toggle(name, force?)`

Переключает boolean-атрибут через `toggleAttribute` и возвращает тот же `App`.
`force: true` добавляет атрибут, `force: false` удаляет, без `force` — инвертирует.

```ts
input.toggle('disabled')
input.toggle('hidden', true)
```

### `data()`

Возвращает живой `DOMStringMap` элемента.

```ts
const dataset = panel.data()
```

### `data(key)`

Возвращает значение dataset или `undefined`. Ключ задаётся в camelCase-формате
dataset, а не как `data-kebab-case`.

```ts
const buildingId = panel.data('buildingId')
```

### `data(key, value)`

Устанавливает одно значение и возвращает тот же `App`. Числа и boolean
приводятся к строке; `null` удаляет ключ.

```ts
panel.data('buildingId', 42).data('ready', true)
panel.data('obsolete', null)
```

### `data(values)`

Устанавливает и удаляет несколько значений одним вызовом.

```ts
panel.data({ buildingId: 42, ready: true, obsolete: null })
```

### `append(...children)`

Добавляет подготовленных детей в конец и возвращает тот же `App`.

```ts
list.append(html('li').text('A'), 'хвост', 0)
```

### `prepend(...children)`

Добавляет подготовленных детей в начало и возвращает тот же `App`.

```ts
list.prepend(html('li').text('Первый'))
```

### `content(child?)`

Заменяет всех детей через `replaceChildren` и возвращает тот же `App`. Принимает
один `Child` или массив. Отсутствующий или `undefined` аргумент очищает детей.
Подписки этого `App` не трогаются; для их снятия есть `clear()`.

```ts
list.content(items.map((item) => html('li').text(item)))
panel.content(html('p').text('Пусто'))
panel.content() // только дети; подписки остаются
```

### `replace(...children)`

Устаревший алиас для `content(children)`. Заменяет всех детей через
`replaceChildren` и возвращает тот же `App`. Один раз за процесс пишет
`console.warn`; `@deprecated` дополнительно зачёркивает метод в редакторе.

```ts
list.replace(...items.map((item) => html('li').text(item)))
```

### `clear()`

Выполняет все функции отписки этого `App`, очищает их реестр, удаляет детей и
возвращает тот же `App`. Сам элемент остаётся в DOM.

```ts
panel.clear().append(html('p').text('Сброшено'))
```

### `on(type, handler, options?)`

Регистрирует типизированный DOM-listener, сохраняет его cleanup и возвращает
функцию отписки. Поддерживаются нативные boolean и `AddEventListenerOptions`.

```ts
const off = button.on('click', handleClick, { once: true })
off()
```

### `find(selector, options?)`

Оборачивает первый подходящий HTML- или SVG-потомок и возвращает `null`, если
совпадений нет. Найденный `App` применяет HTML-свойства или SVG-атрибуты в
зависимости от типа элемента. С `{ all: true }` оборачивает все совпадения и
возвращает массив, пустой при их отсутствии. `{ all: false }` и `{}` сохраняют
режим одного результата.

```ts
panel.find('.status')?.style({ opacity: 1 }).text('Готово')
panel.find('[data-ready]', { all: true }).forEach((item) => item.data('seen', true))
```

Если `all` — runtime-`boolean`, а не литерал, результат будет union
`App | App[] | null`; сузьте его перед использованием.

### `findAll(selector)`

Устаревший алиас для `find(selector, { all: true })`. Оборачивает все подходящие
HTML- и SVG-потомки; если совпадений нет, возвращает пустой массив. Один раз за
процесс пишет `console.warn`.

```ts
panel.findAll('[data-ready]').forEach((item) => item.data('seen', true))
```

### `dispose()`

Выполняет зарегистрированные функции отписки и удаляет элемент из дерева.
Повторное добавление `node` не восстанавливает listeners или привязки `bind`.

```ts
panel.dispose()
```

## Автоматическое наблюдение за lifecycle

### `watch(root)`

Наблюдает за удалёнными потомками document, элемента или shadow root. В конце
mutation batch снимает DOM-listeners и привязки `bind` с элементов, которые
остались отключены.
Синхронно перемещённые элементы остаются активны. Возвращаемая функция отключает
observer, но не вызывает dispose для `App`.

```ts
const stop = watch(document.body)

container.replaceChildren()
stop()
```

## Дети

Значения `Child` рекурсивно разворачиваются. `App` превращается в `app.node`,
строки и числа — в текст, `null`, `undefined` и `false` пропускаются. Числовой
ноль сохраняется.

```ts
const list = html('ul').append([
  items.map((item) => html('li').text(item)),
  condition && html('li').text('Дополнительно'),
])
```

## Границы lifecycle

- Отслеживаются listeners из `config.on` и `app.on()`, а также polling из `app.bind()`.
- `clear()` и `dispose()` не вызывают рекурсивный dispose дочерних `App`.
- Обёртка из `find()` владеет только подписками, добавленными через неё.
- Повторное добавление удалённого элемента не восстанавливает listeners или привязки.

## Вне области ответственности

- MathML.
- Парсинг и санитизация внешнего SVG.
- Шаблоны, JSX, virtual DOM и автоматический render.
- Автоматическое отслеживание lifecycle через `MutationObserver`.
