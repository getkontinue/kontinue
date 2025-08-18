import { createContext } from "react"
import type { TextProps, TextStyle } from "react-native"

export const TextContext = createContext<
  TextProps & {
    style?: TextStyle
  }
>({})
