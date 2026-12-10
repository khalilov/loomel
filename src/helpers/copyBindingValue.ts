export const copyBindingValue = <Value>(value: Value, seen = new WeakMap<object, unknown>()): Value => {
  if (typeof value === 'object' && value !== null) {
    const prototype = Object.getPrototypeOf(value)
    const existing = seen.get(value)
    const supported = Array.isArray(value) || prototype === Object.prototype || prototype === null
    const copy = Array.isArray(value) ? new Array(value.length) : Object.create(prototype)

    if (seen.has(value)) {
      return existing as Value
    }

    if (supported) {
      seen.set(value, copy)
      for (const key of Object.keys(value)) {
        Object.defineProperty(copy, key, {
          value: copyBindingValue(Reflect.get(value, key), seen),
          enumerable: true,
          writable: true,
          configurable: true,
        })
      }

      return copy
    }

    throw new TypeError('bind deep comparison supports only plain objects and arrays')
  }

  return value
}
