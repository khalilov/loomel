import { each } from 'objwalk'
import { type StyleProps } from '../types'

const UNITLESS_PROPERTIES = new Set([
  'animationIterationCount',
  'aspectRatio',
  'borderImageOutset',
  'borderImageSlice',
  'borderImageWidth',
  'columnCount',
  'fillOpacity',
  'flex',
  'flexGrow',
  'flexShrink',
  'floodOpacity',
  'fontWeight',
  'gridArea',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnStart',
  'gridRow',
  'gridRowEnd',
  'gridRowStart',
  'lineClamp',
  'lineHeight',
  'opacity',
  'order',
  'orphans',
  'scale',
  'stopOpacity',
  'strokeDasharray',
  'strokeDashoffset',
  'strokeMiterlimit',
  'strokeOpacity',
  'strokeWidth',
  'tabSize',
  'widows',
  'zIndex',
  'zoom',
])

export const applyStyle = (element: HTMLElement | SVGElement, props: StyleProps): void => {
  each(
    props,
    (property, value) => {
      const custom = property.startsWith('--')
      let normalized = String(value)

      if (typeof value === 'number' && value !== 0 && custom === false && UNITLESS_PROPERTIES.has(property) === false) {
        normalized = `${value}px`
      }

      if (custom) {
        element.style.setProperty(property, normalized)
      } else {
        Reflect.set(element.style, property, normalized)
      }
    },
    { shallow: true, metadata: false }
  )
}
