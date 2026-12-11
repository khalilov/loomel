export interface App<T extends Element = Element> {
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
  find(sel: string, options: FindOptions & { all: true }): Array<App<HTMLElement> | App<SVGElement>>
  find(sel: string, options: FindOptions & { all?: false }): App<HTMLElement> | App<SVGElement> | null
  find(
    sel: string,
    options?: FindOptions,
  ): App<HTMLElement> | App<SVGElement> | null | Array<App<HTMLElement> | App<SVGElement>>
  /** @deprecated Use `find(sel, { all: true })` instead. */
  findAll(sel: string): Array<App<HTMLElement> | App<SVGElement>>
  dispose(): void
}

export interface FindOptions {
  all?: boolean
}

type ChildApp = { readonly node: Node }

export type Child = Element | ChildApp | string | number | null | undefined | false | Child[]

export type DataValue = string | number | boolean | null

export type SvgAttributeValue = string | number

export type StyleProps = Partial<{
  [K in keyof CSSStyleDeclaration as CSSStyleDeclaration[K] extends string ? K : never]: string | number
}> &
  Partial<Record<`--${string}`, string>>

export interface SvgAttributes {
  style?: StyleProps
  dataset?: Record<string, string>
  [attr: string]: SvgAttributeValue | StyleProps | Record<string, string> | undefined
}

export type SetProps<T extends Element> = T extends HTMLElement ? Partial<T> : SvgAttributes

export interface HtmlElementConfig<Tag extends keyof HTMLElementTagNameMap> {
  props?: Partial<HTMLElementTagNameMap[Tag]>
  on?: {
    [K in keyof GlobalEventHandlersEventMap]?: (event: GlobalEventHandlersEventMap[K]) => void
  }
  children?: Child | Child[]
}

export interface SvgElementConfig {
  props?: SvgAttributes
  on?: {
    [K in keyof GlobalEventHandlersEventMap]?: (event: GlobalEventHandlersEventMap[K]) => void
  }
  children?: Child | Child[]
}

export interface BindOptions<Value> {
  compare?: 'identity' | 'deep' | ((previous: Value, current: Value) => boolean)
  missing?: 'clear' | 'dispose'
  latency?: number
}

export interface BindingInput<Value> {
  source: Value | (() => Value)
  callback: (value: Exclude<Value, undefined>) => void
  options?: BindOptions<Value>
  clear: () => void
  dispose: () => void
  subscriptions: Set<() => void>
}

export interface ApplyConfigInput<Props> {
  app: Pick<App, 'on' | 'append'>
  setter: (props: Props) => void
  config: Pick<SvgElementConfig, 'on' | 'children'> & { props?: Props }
}
