import { Children, cloneElement, type ReactElement, useContext } from "react"

import type { ImageStyle } from "expo-image"
import type { LucideIcon } from "lucide-react-native"

import { useTheme } from "@/theme"
import { constants } from "@/theme/constants"
import { TextContext } from "@/theme/contexts/TextContext"

export const iconSizes = {
  regular: constants.spacing[6],
  slot: constants.spacing[5],
  "slot-slot": constants.spacing[4],
} as const

export type IconProps = {
  size?: keyof typeof iconSizes
  style?: ImageStyle
  color?: string
  children: ReactElement<LucideIcon>
}

export function KIcon({ size = "regular", style, color, children }: IconProps) {
  const textCtx = useContext(TextContext)
  const pxSize = iconSizes[size] || iconSizes.regular
  const theme = useTheme()

  const iconColor = color === "accent" ? theme.accentScale[7] : color || textCtx?.style?.color || theme.grayScale[11]

  const child = Children.only(children)

  return cloneElement(child, {
    size: pxSize,
    style,
    color: iconColor,
  })
}
