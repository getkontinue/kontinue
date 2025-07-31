import { useContext } from "react"
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from "react-native"

import { TextContext } from "@/theme/contexts/TextContext"

export interface TextProps extends RNTextProps {
  style?: TextStyle | (TextStyle | undefined)[]
  children: React.ReactNode
}

export function KText({ style, children, ...props }: TextProps) {
  const ctx = useContext(TextContext)
  const mergedStyle = [ctx?.style, style].filter(Boolean)
  return (
    <RNText {...ctx} {...props} style={mergedStyle}>
      {children}
    </RNText>
  )
}
