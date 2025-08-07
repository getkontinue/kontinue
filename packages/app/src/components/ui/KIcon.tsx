import { Children, cloneElement, type ReactElement } from "react"

import { Image, type ImageStyle } from "expo-image"
import type { LucideIcon } from "lucide-react-native"

import { useTheme } from "@/theme"
import { constants } from "@/theme/constants"

export const iconMap = {
  archive: require("@/assets/images/icons/Archive.png"),
  box: require("@/assets/images/icons/Box.png"),
  "chevron left": require("@/assets/images/icons/ChevronLeft.png"),
  cloud: require("@/assets/images/icons/Cloud.png"),
  home: require("@/assets/images/icons/Home.png"),
  "plus square": require("@/assets/images/icons/PlusSquare.png"),
  plus: require("@/assets/images/icons/Plus.png"),
  server: require("@/assets/images/icons/Server.png"),
  tablet: require("@/assets/images/icons/Tablet.png"),
  user: require("@/assets/images/icons/User.png"),
  search: require("@/assets/images/icons/Search.png"),
  bell: require("@/assets/images/icons/Bell.png"),
  check: require("@/assets/images/icons/Check.png"),
  "check circle": require("@/assets/images/icons/CheckCircle.png"),
  "arrow left": require("@/assets/images/icons/ArrowLeft.png"),
  "arrow right": require("@/assets/images/icons/ArrowRight.png"),
  "arrow up": require("@/assets/images/icons/ArrowUp.png"),
  "arrow down": require("@/assets/images/icons/ArrowDown.png"),
  "arrow left circle": require("@/assets/images/icons/ArrowLeftCircle.png"),
  "arrow right circle": require("@/assets/images/icons/ArrowRightCircle.png"),
  "arrow up circle": require("@/assets/images/icons/ArrowUpCircle.png"),
  "arrow down circle": require("@/assets/images/icons/ArrowDownCircle.png"),
  "bar chart": require("@/assets/images/icons/BarChart.png"),
  filter: require("@/assets/images/icons/Filter.png"),
  navigation: require("@/assets/images/icons/Navigation.png"),
  play: require("@/assets/images/icons/Play.png"),
  "plus circle": require("@/assets/images/icons/PlusCircle.png"),
  "chevron up": require("@/assets/images/icons/ChevronUp.png"),
  "chevron up double": require("@/assets/images/icons/ChevronUpDouble.png"),
  "chevron up triple": require("@/assets/images/icons/ChevronUpTriple.png"),
  "chevron down": require("@/assets/images/icons/ChevronDown.png"),
  "chevron down double": require("@/assets/images/icons/ChevronDownDouble.png"),
  "chevron down triple": require("@/assets/images/icons/ChevronDownTriple.png"),
} as const

export type IconName = keyof typeof iconMap

export const iconSizes = {
  regular: constants.spacing[6],
  slot: constants.spacing[5],
  "slot-slot": constants.spacing[4],
}

export type IconProps = {
  size?: keyof typeof iconSizes
  style?: ImageStyle
  color?: string
} & (
  | {
      children?: never
      name: IconName
    }
  | {
      name?: never
      children: ReactElement<LucideIcon>
    }
)

export function KIcon({ size = "regular", name, style, color, children }: IconProps) {
  const pxSize = iconSizes[size] || iconSizes.regular
  const theme = useTheme()

  const iconColor = color === "accent" ? theme.accentScale[7] : color || theme.grayScale[11]

  if (children) {
    const child = Children.only(children)

    return cloneElement(child, {
      size: pxSize,
      color: iconColor,
    })
  }

  return <Image source={iconMap[name]} style={[{ width: pxSize, height: pxSize }, style]} tintColor={iconColor} />
}
