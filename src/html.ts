import { applyConfig } from './helpers/applyConfig'
import { apply } from './helpers/apply'
import { makeApp } from './helpers/makeApp'
import { type App, type HtmlElementConfig } from './types'

export const html = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  config?: HtmlElementConfig<Tag>,
): App<HTMLElementTagNameMap[Tag]> => {
  const node = document.createElement(tag)
  const setter = (props: Partial<HTMLElement>) => apply(node, props)
  const app = makeApp(node, setter)

  if (config) {
    applyConfig({ app, setter, config })
  }

  return app
}
