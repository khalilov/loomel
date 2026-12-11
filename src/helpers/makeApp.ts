import { each } from 'objwalk'
import { type App, type Child, type DataValue, type FindOptions, type SetProps } from '../types'
import { registerLifecycle } from '../lifecycle'
import { apply } from './apply'
import { applySvg } from './applySvg'
import { applyStyle } from './applyStyle'
import { createBinding } from './createBinding'
import { flatten } from './flatten'
import { resolveChild } from './resolveChild'
import { warn } from './warn.ts'

export const makeApp = <T extends HTMLElement | SVGElement>(
  node: T,
  setter: (props: SetProps<T>) => void,
): App<T> => {
  const subscriptions = new Set<() => void>()
  const cleanup = (): void => {
    subscriptions.forEach((off) => off())
    subscriptions.clear()
  }
  const unregister = registerLifecycle(node, cleanup)
  const data = ((keyOrValues?: string | Record<string, DataValue | undefined>, value?: DataValue) => {
    if (keyOrValues === undefined) {
      return node.dataset
    } else if (typeof keyOrValues === 'string') {
      if (value === undefined) {
        return node.dataset[keyOrValues]
      } else if (value === null) {
        delete node.dataset[keyOrValues]
      } else {
        node.dataset[keyOrValues] = String(value)
      }
    } else {
      each(
        keyOrValues,
        (key, nextValue) => {
          if (nextValue === null) {
            delete node.dataset[key]
          } else if (nextValue !== undefined) {
            node.dataset[key] = String(nextValue)
          }
        },
        { shallow: true, metadata: false }
      )
    }

    return app
  }) as App<T>['data']

  const findAllApps = (sel: string): Array<App<HTMLElement> | App<SVGElement>> => {
    const found: Array<App<HTMLElement> | App<SVGElement>> = []

    for (const element of node.querySelectorAll(sel)) {
      if (element instanceof HTMLElement) {
        found.push(makeApp(element, (props) => apply(element, props)))
      } else if (element instanceof SVGElement) {
        found.push(makeApp(element, (props) => applySvg(element, props)))
      }
    }

    return found
  }

  const find = ((sel: string, options?: FindOptions) => {
    if (options?.all) {
      return findAllApps(sel)
    }

    const element = node.querySelector(sel)

    if (element instanceof HTMLElement) {
      return makeApp(element, (props) => apply(element, props))
    } else if (element instanceof SVGElement) {
      return makeApp(element, (props) => applySvg(element, props))
    }

    return null
  }) as App<T>['find']

  const app: App<T> = {
    node,
    get parent() {
      const { parentNode } = node

      if (parentNode instanceof HTMLElement) {
        return makeApp(parentNode, (props) => apply(parentNode, props))
      } else if (parentNode instanceof SVGElement) {
        return makeApp(parentNode, (props) => applySvg(parentNode, props))
      }

      return null
    },
    get connected() {
      return node.isConnected
    },
    set(props) {
      setter(props)
      return app
    },
    style(props) {
      applyStyle(node, props)
      return app
    },
    text(value) {
      const content = value === undefined || value === null ? '' : String(value)

      node.textContent = content
      return app
    },
    attr(name, value) {
      if (value === null) {
        node.removeAttribute(name)
      } else {
        node.setAttribute(name, String(value))
      }

      return app
    },
    toggle(name, force) {
      node.toggleAttribute(name, force)
      return app
    },
    data,
    append(...children) {
      node.append(...flatten(children).map(resolveChild))
      return app
    },
    prepend(...children) {
      node.prepend(...flatten(children).map(resolveChild))
      return app
    },
    content(child) {
      const children: Child[] = child === undefined ? [] : [child]

      node.replaceChildren(...flatten(children).map(resolveChild))
      return app
    },
    replace(...children) {
      warn('replace() is deprecated; use content() instead')
      return app.content(children)
    },
    bind(source, callback = () => {}, options = undefined) {
      return createBinding({
        source,
        callback,
        options,
        clear: app.content,
        dispose: app.dispose,
        subscriptions,
      })
    },
    clear() {
      cleanup()
      node.replaceChildren()
      return app
    },
    on(type, handler, options) {
      const listener = handler as EventListener
      node.addEventListener(type, listener, options)
      const off = () => node.removeEventListener(type, listener, options)
      subscriptions.add(off)
      return off
    },
    query(sel) {
      warn('query() is potentially deprecated; use find() instead')
      return node.querySelector(sel)
    },
    queryAll(sel) {
      warn('queryAll() is potentially deprecated; use find(sel, { all: true }) instead')
      return node.querySelectorAll(sel)
    },
    find,
    findAll(sel) {
      warn('findAll() is deprecated; use find(sel, { all: true }) instead')
      return findAllApps(sel)
    },
    dispose() {
      cleanup()
      unregister()
      node.remove()
    },
  }

  return app
}
