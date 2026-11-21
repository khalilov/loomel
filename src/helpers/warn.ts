const warned = new Set<string>()

export const warn = (message: string): void => {
  const isFirst = !warned.has(message)

  if (isFirst) {
    warned.add(message)
    console.warn(message)
  }
}

export const resetDeprecatedWarnings = (): void => {
  warned.clear()
}
