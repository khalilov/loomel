import { each } from 'objwalk'
import { type StyleProps } from '../types'
import { applyStyle } from './applyStyle'

export const apply = <T extends HTMLElement>(element: T, props: Partial<T>): void => {
  each(
    props,
    (key, value) => {
      if (value !== undefined) {
        switch (key) {
          case 'className': {
            element.className = String(value)
            break
          }
          case 'style': {
            applyStyle(element, value as StyleProps)
            break
          }
          case 'dataset': {
            Object.assign(element.dataset, value)
            break
          }
          case 'textContent': {
            element.textContent = String(value)
            break
          }
          default: {
            Reflect.set(element, key, value)
          }
        }
      }
    },
    { shallow: true, metadata: false }
  )
}
