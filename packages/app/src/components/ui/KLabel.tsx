import { Children, cloneElement, createContext, type ReactNode, useContext, useMemo } from "react"
import { StyleSheet, type TextStyle, TouchableOpacity, View, type ViewStyle } from "react-native"

import Animated from "react-native-reanimated"

import { constants } from "@/theme/constants"
import { TextContext } from "@/theme/contexts/TextContext"
import type { Theme } from "@/theme/contexts/ThemeContext"
import { useTheme } from "@/theme/useTheme"

const SlotContext = createContext<ReactNode | null>(null)

type LabelVariant = {
  view: ViewStyle
  text: TextStyle
}

type Variant = "primary" | "soft" | "outline" | "ghost"

const getVariants = (variant: Variant, theme: Theme): LabelVariant => {
  switch (variant) {
    case "primary":
      return {
        view: {
          backgroundColor: theme.accentScale[7],
        },
        text: {
          color: theme.accentContrast,
        },
      }

    case "soft":
      return {
        view: {
          backgroundColor: theme.accentScaleAlpha[3],
        },
        text: {
          color: theme.accentScaleAlpha[9],
        },
      }

    case "outline":
      return {
        view: {
          backgroundColor: "transparent",
          borderColor: theme.accentScale[9],
          borderWidth: constants.borderWidths.thin,
        },
        text: {
          color: theme.accentScale[9],
        },
      }

    case "ghost":
      return {
        view: {
          backgroundColor: "transparent",
        },
        text: {
          color: theme.accentScale[9],
        },
      }
  }
}

export interface KLabelProps {
  children: React.ReactNode
  onPress?: () => void
  variant?: Variant
  size?: "regular" | "slot" | "slot-slot"
  style?: ViewStyle
  icon?: boolean
}

function LabelBase({ children, variant = "outline", size = "regular", style, onPress, icon }: KLabelProps) {
  const theme = useTheme()
  const v = getVariants(variant, theme)

  const childArray = Children.toArray(children)
  const slotIndex = childArray.findIndex((child) => {
    // biome-ignore lint/suspicious/noDoubleEquals: has to check non-strict
    return (child as React.ReactElement).type.toString() == LabelSlot.toString()
  })

  const sizeStyles = useMemo(() => {
    switch (size) {
      case "slot-slot":
        return {
          height: constants.spacing[5],
          paddingVertical: constants.spacing[1],
          paddingLeft: icon ? 0 : slotIndex === 0 || slotIndex === -1 ? constants.spacing[1] : constants.spacing[0],
          paddingRight: icon
            ? 0
            : slotIndex === childArray.length - 1 || slotIndex === -1
              ? constants.spacing[1]
              : constants.spacing[0],
          borderRadius: 16,
        }
      case "slot":
        return {
          height: constants.spacing[6],
          paddingVertical: constants.spacing[1],
          paddingLeft: icon ? 0 : slotIndex === 0 || slotIndex === -1 ? constants.spacing[3] : constants.spacing[2],
          paddingRight: icon
            ? 0
            : slotIndex === childArray.length - 1 || slotIndex === -1
              ? constants.spacing[3]
              : constants.spacing[2],
          minWidth: icon ? 0 : 45,
          borderRadius: 16,
        }
      case "regular":
      default:
        return {
          height: constants.spacing[7],
          paddingVertical: constants.spacing[1],
          paddingLeft: icon ? 0 : slotIndex === 0 || slotIndex === -1 ? constants.spacing[4] : constants.spacing[2],
          paddingRight: icon
            ? 0
            : slotIndex === childArray.length - 1 || slotIndex === -1
              ? constants.spacing[3]
              : constants.spacing[4],
          minWidth: icon ? 0 : 45,
          borderRadius: 24,
        }
    }
  }, [size, slotIndex, childArray.length, icon])

  const renderableLabel = <View />

  let labelView = (
    <Animated.View style={[styles.base, v.view, sizeStyles]}>
      <TextContext.Provider
        value={{
          style: StyleSheet.flatten([styles.text, v.text]),
          numberOfLines: 1,
          ellipsizeMode: "tail",
        }}
      >
        <View style={[styles.contentRow, style]}>{childArray.length === 0 ? renderableLabel : children}</View>
      </TextContext.Provider>
    </Animated.View>
  )

  if (onPress) {
    labelView = (
      <TouchableOpacity activeOpacity={0.4} onPress={onPress}>
        {labelView}
      </TouchableOpacity>
    )
  }

  return <SlotContext.Provider value={renderableLabel}>{labelView}</SlotContext.Provider>
}

function LabelSlot({ children }: { children: ReactNode }) {
  const Label = useContext(SlotContext)
  if (!Label) {
    throw new Error("Label.Slot must be used within a Label component")
  }
  // @ts-ignore
  return cloneElement(Label, { children })
}

type LabelComponent = typeof LabelBase & {
  Slot: typeof LabelSlot
}

const KLabel = LabelBase as LabelComponent
KLabel.Slot = LabelSlot
export { KLabel }

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start", // Don't stretch to full width
    transitionProperty: ["backgroundColor"],
    transitionDuration: "200ms",
    transitionTimingFunction: "ease-out",
  },
  text: {
    fontSize: constants.fontSizes[2],
    // fontWeight: constants.fontWeights.medium,
    lineHeight: constants.lineHeights[2],
    letterSpacing: constants.letterSpacings[2],
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: constants.spacing[0.5],
  },
})
