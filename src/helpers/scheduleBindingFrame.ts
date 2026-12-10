const callbacks = new Set<() => void>()
let frame: number | undefined
let running = false

const tick = (): void => {
  const pending = [...callbacks]

  running = true
  frame = undefined
  for (const callback of pending) {
    if (callbacks.has(callback)) {
      callback()
    }
  }
  running = false
  if (callbacks.size > 0) {
    frame = requestAnimationFrame(tick)
  }
}

export const scheduleBindingFrame = (callback: () => void): (() => void) => {
  callbacks.add(callback)
  try {
    if (!running && frame === undefined) {
      frame = requestAnimationFrame(tick)
    }
  } catch (error) {
    callbacks.delete(callback)
    throw error
  }

  return () => {
    callbacks.delete(callback)
    if (callbacks.size === 0 && frame !== undefined) {
      cancelAnimationFrame(frame)
      frame = undefined
    }
  }
}
