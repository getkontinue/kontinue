import { Children, cloneElement, createContext, type ReactNode, useContext, useMemo } from "react"
import { StyleSheet, type TextStyle, View, type ViewStyle } from "react-native"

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
          backgroundColor: theme.grayScale[11],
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
          color: theme.grayScale[9],
        },
      }

    case "outline":
      return {
        view: {
          backgroundColor: "transparent",
          borderColor: theme.grayScale[9],
          borderWidth: constants.borderWidths.thin,
        },
        text: {
          color: theme.grayScale[11],
        },
      }

    case "ghost":
      return {
        view: {
          backgroundColor: "transparent",
        },
        text: {
          color: theme.grayScale[9],
        },
      }
  }
}

export interface KLabelProps {
  children: React.ReactNode
  variant?: Variant
  size?: "regular" | "slot"
  style?: ViewStyle
}

function LabelBase({ children, variant = "outline", size = "regular", style }: KLabelProps) {
  const theme = useTheme()
  const v = useMemo(() => getVariants(variant, theme), [variant, theme])

  const childArray = Children.toArray(children)
  const slotIndex = childArray.findIndex((child) => {
    // biome-ignore lint/suspicious/noDoubleEquals: has to check non-strict
    return (child as React.ReactElement).type == LabelSlot
  })

  const sizeStyles = useMemo(() => {
    switch (size) {
      case "slot":
        return {
          height: constants.spacing[6],
          paddingVertical: constants.spacing[1],
          paddingLeft: constants.spacing[2],
          paddingRight: constants.spacing[2],
          gap: constants.spacing[1],
          borderRadius: 18,
        }
      case "regular":
      default:
        return {
          height: constants.spacing[7],
          paddingVertical: constants.spacing[1],
          paddingLeft: slotIndex === 0 || slotIndex === -1 ? constants.spacing[3] : constants.spacing[2],
          paddingRight:
            slotIndex === childArray.length - 1 || slotIndex === -1 ? constants.spacing[3] : constants.spacing[2],
          gap: constants.spacing[2],
          borderRadius: 24,
        }
    }
  }, [size, slotIndex, childArray.length])

  const dynamic = {
    ...sizeStyles,
  }

  const renderableLabel = <View />

  return (
    <SlotContext.Provider value={renderableLabel}>
      <View style={[styles.base, v.view, dynamic, style]}>
        <TextContext.Provider
          value={{
            style: [styles.text, v.text],
            numberOfLines: 1,
            ellipsizeMode: "tail",
          }}
        >
          <View style={styles.contentRow}>{childArray.length === 0 ? renderableLabel : children}</View>
        </TextContext.Provider>
      </View>
    </SlotContext.Provider>
  )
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
  } as ViewStyle,
  text: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.medium,
    lineHeight: constants.lineHeights[2],
    letterSpacing: constants.letterSpacings[2],
  } as TextStyle,
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: constants.spacing[1],
  } as ViewStyle,
  slot: {
    alignItems: "center",
    justifyContent: "center",
  } as ViewStyle,
})
