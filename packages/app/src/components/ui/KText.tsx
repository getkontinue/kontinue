import { useContext } from "react"
import { type TextProps as RNTextProps, StyleSheet, type TextStyle } from "react-native"

import Animated from "react-native-reanimated"

import { TextContext } from "@/theme/contexts/TextContext"

export interface TextProps extends RNTextProps {
  style?: TextStyle | (TextStyle | undefined)[]
  children: React.ReactNode
}

export function KText({ style, children, ...props }: TextProps) {
  const ctx = useContext(TextContext)
  return (
    <Animated.Text {...ctx} {...props} style={[styles.base, ctx?.style, style]}>
      {children}
    </Animated.Text>
  )
}

const styles = StyleSheet.create({
  base: {
    transitionProperty: ["color"],
    transitionDuration: "200ms",
    transitionTimingFunction: "ease-out",
  },
})
