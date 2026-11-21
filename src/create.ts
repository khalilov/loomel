import { html } from './html'
import { warn } from './helpers/warn.ts'
import { type App, type HtmlElementConfig } from './types'

/** @deprecated Use html() */
export const create = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  config?: HtmlElementConfig<Tag>,
): App<HTMLElementTagNameMap[Tag]> => {
  warn('create() is deprecated; use html() instead')
  return html(tag, config)
}
