import { applyConfig } from './helpers/applyConfig'
import { applySvg } from './helpers/applySvg'
import { makeApp } from './helpers/makeApp'
import { type App, type SvgAttributes, type SvgElementConfig } from './types'

const SVG_NS = 'http://www.w3.org/2000/svg' as const

export const svg = <Tag extends keyof SVGElementTagNameMap>(
  tag: Tag,
  config?: SvgElementConfig,
): App<SVGElementTagNameMap[Tag]> => {
  const node = document.createElementNS(SVG_NS, tag)
  const setter = (props: SvgAttributes) => applySvg(node, props)
  const app = makeApp(node, setter)

  if (config) {
    applyConfig({ app, setter, config })
  }

  return app
}
