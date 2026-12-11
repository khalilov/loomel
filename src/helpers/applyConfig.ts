import { each } from 'objwalk'
import { type ApplyConfigInput } from '../types'

export const applyConfig = <Props>({ app, setter, config: { props, on, children } }: ApplyConfigInput<Props>): void => {
  if (props) {
    setter(props)
  }

  if (on) {
    each(
      on,
      (type, handler) => {
        app.on(type as keyof GlobalEventHandlersEventMap, handler as EventListener)
      },
      { shallow: true, metadata: false },
    )
  }

  if (children) {
    app.append(children)
  }
}
