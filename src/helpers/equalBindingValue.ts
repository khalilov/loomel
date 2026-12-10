export const equalBindingValue = (
  previous: unknown,
  current: unknown,
  previousSeen = new WeakMap<object, object>(),
  currentSeen = new WeakMap<object, object>()
): boolean => {
  if (Object.is(previous, current)) {
    return true
  }

  if (typeof previous === 'object' && previous !== null && typeof current === 'object' && current !== null) {
    const previousKeys = Object.keys(previous)
    const currentKeys = Object.keys(current)
    const samePrototype = Object.getPrototypeOf(previous) === Object.getPrototypeOf(current)
    let sameLength = true

    if (Array.isArray(previous) && Array.isArray(current)) {
      sameLength = previous.length === current.length
    }

    if (previousSeen.has(previous) || currentSeen.has(current)) {
      return previousSeen.get(previous) === current && currentSeen.get(current) === previous
    }

    if (samePrototype && sameLength && previousKeys.length === currentKeys.length) {
      previousSeen.set(previous, current)
      currentSeen.set(current, previous)
      return previousKeys.every((key) => {
        return (
          Object.hasOwn(current, key) &&
          equalBindingValue(Reflect.get(previous, key), Reflect.get(current, key), previousSeen, currentSeen)
        )
      })
    }
  }

  return false
}
