import { createContext } from "react"

import type { generateRadixColors } from "../generateColors"

export type Theme = ReturnType<typeof generateRadixColors>

export const ThemeContext = createContext<Theme | null>(null)
