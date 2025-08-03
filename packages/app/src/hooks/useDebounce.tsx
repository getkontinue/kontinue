import { useCallback, useRef } from "react"

interface UseDebounceOptions {
  delay?: number
  accumulate?: boolean
}

/**
 * A flexible debounce hook that can either debounce individual calls or accumulate multiple calls.
 *
 * @param callback - The function to debounce
 * @param options - Configuration options
 * @param options.delay - Delay in milliseconds (default: 300)
 * @param options.accumulate - Whether to accumulate multiple calls into a single object (default: false)
 * @returns A debounced version of the callback
 */
export function useDebounce<T extends (...args: any[]) => void>(callback: T, options: UseDebounceOptions = {}): T {
  const { delay = 300, accumulate = false } = options
  const timeoutRef = useRef<NodeJS.Timeout>(null)
  const accumulatedDataRef = useRef<Record<string, any>>({})

  // biome-ignore lint/correctness/useExhaustiveDependencies: <explanation>
  const debouncedCallback = useCallback(
    ((...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }

      if (accumulate && args.length === 2 && typeof args[0] === "string") {
        // Accumulate field-value pairs for batch updates
        const [field, value] = args
        accumulatedDataRef.current[field] = value

        timeoutRef.current = setTimeout(() => {
          const data = { ...accumulatedDataRef.current }
          accumulatedDataRef.current = {}
          callback(data as any)
        }, delay)
      } else {
        // Standard debounce behavior
        timeoutRef.current = setTimeout(() => {
          callback(...args)
        }, delay)
      }
    }) as T,
    [callback, delay, accumulate],
  )

  return debouncedCallback
}

/**
 * A specialized hook for debouncing field updates that accumulates changes.
 * Useful for forms where you want to batch multiple field changes into a single API call.
 *
 * @param callback - Function that receives accumulated changes as an object
 * @param delay - Delay in milliseconds (default: 1000)
 * @returns A function that accepts (field: string, value: any) and accumulates changes
 */
export function useDebounceFields(callback: (changes: Record<string, any>) => void, delay: number = 1000) {
  return useDebounce(callback, { delay, accumulate: true })
}
