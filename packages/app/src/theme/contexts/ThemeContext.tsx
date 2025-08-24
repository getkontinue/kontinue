import { createContext } from "react"

import type { generateRadixColors } from "../generateColors"

export type Theme = ReturnType<typeof generateRadixColors> & {
  appearance: "light" | "dark"
  destructive: string
}

export const ThemeContext = createContext<Theme | null>(null)
