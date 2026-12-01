import { useState } from "react"

export function usePrevious<T>(value: T): T | undefined {
  const [history, setHistory] = useState({ current: value, previous: value })
  if (!Object.is(history.current, value)) {
    setHistory({ current: value, previous: history.current })
    return history.current
  }
  return history.previous
}
