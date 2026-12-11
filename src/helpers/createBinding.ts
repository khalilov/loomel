import { type BindingInput } from '../types'
import { clone, equally } from 'objwalk'
import { scheduleBindingFrame } from './scheduleBindingFrame'

export const createBinding = <Value>({
  source,
  callback = () => {},
  options: { compare = 'deep', missing = 'clear', latency } = {},
  clear,
  dispose,
  subscriptions,
}: BindingInput<Value>): (() => void) => {
  let active = true
  let initialized = false
  let previous: Value
  let previousSource: Value
  let cancel = () => {}
  const stop = (): void => {
    active = false
    cancel()
    subscriptions.delete(stop)
  }
  const check = (): void => {
    const current = typeof source === 'function' ? (source as () => Value)() : source
    let equal = false

    if (initialized) {
      if (typeof compare === 'function') {
        equal = compare(previous, current)
      } else if (compare === 'identity') {
        equal = Object.is(previous, current)
      } else {
        equal = Object.is(previousSource, current) && equally(previous, current, { enumerable: true })
      }
    }

    if (active && (!initialized || !equal)) {
      previous = compare === 'identity' ? current : clone(current, { enumerable: true })
      previousSource = current
      initialized = true
      if (current !== undefined) {
        callback(current as Exclude<Value, undefined>)
      } else if (missing === 'dispose') {
        dispose()
      } else {
        clear()
      }
    }
  }
  const poll = (): void => {
    try {
      check()
    } catch (error) {
      stop()
      console.error(error)
    }
  }
  const timeout = (): void => {
    poll()
    if (active) {
      const handle = setTimeout(timeout, latency)

      cancel = () => clearTimeout(handle)
    }
  }

  if (latency === undefined || (Number.isFinite(latency) && latency >= 0)) {
    subscriptions.add(stop)
    try {
      check()
      if (active) {
        if (latency === undefined) {
          cancel = scheduleBindingFrame(poll)
        } else {
          const handle = setTimeout(timeout, latency)

          cancel = () => clearTimeout(handle)
        }
      }
    } catch (error) {
      stop()
      throw error
    }

    return stop
  }

  throw new RangeError('bind latency must be a finite non-negative number')
}
