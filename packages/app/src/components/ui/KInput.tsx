import { Children, createContext, type ForwardedRef, type ReactNode, useContext, useMemo, useState } from "react"
import { StyleSheet, TextInput, type TextInputProps, type TextStyle, View, type ViewStyle } from "react-native"

import Animated from "react-native-reanimated"

import { constants } from "@/theme/constants"
import type { Theme } from "@/theme/contexts/ThemeContext"
import { useTheme } from "@/theme/useTheme"

const SlotContext = createContext<ReactNode | null>(null)

type InputVariant = {
  view: {
    default: Partial<ViewStyle>
    focused: Partial<ViewStyle>
    disabled: Partial<ViewStyle>
  }
  text: {
    default: Partial<TextStyle>
    focused?: Partial<TextStyle>
    disabled?: Partial<TextStyle>
  }
}

type Variant = "primary" | "soft" | "ghost"

const getVariants = (variant: Variant, theme: Theme): InputVariant => {
  switch (variant) {
    case "primary":
      return {
        view: {
          default: {
            backgroundColor: theme.grayScale[0],
            borderColor: theme.grayScaleAlpha[7],
            borderWidth: 1,
          },
          focused: {
            borderColor: theme.accentScale[10],
            borderWidth: 1,
          },
          disabled: {
            backgroundColor: theme.grayScaleAlpha[5],
            borderWidth: 1,
          },
        },
        text: {
          default: {
            color: theme.grayScale[10],
          },
          disabled: {
            color: theme.grayScale[7],
          },
        },
      }

    case "soft":
      return {
        view: {
          default: {
            backgroundColor: theme.accentScaleAlpha[1],
            borderColor: "transparent",
          },
          focused: {
            backgroundColor: theme.accentScaleAlpha[1],
          },
          disabled: {
            backgroundColor: theme.grayScaleAlpha[1],
          },
        },
        text: {
          default: {
            color: theme.grayScale[10],
          },
          disabled: {
            color: theme.grayScale[7],
          },
        },
      }

    case "ghost":
      return {
        view: {
          default: {
            backgroundColor: "transparent",
            borderColor: "transparent",
            borderWidth: 1,
          },
          focused: {
            backgroundColor: theme.grayScaleAlpha[2],
          },
          disabled: {
            backgroundColor: "transparent",
          },
        },
        text: {
          default: {
            color: theme.grayScale[10],
          },
          disabled: {
            color: theme.grayScale[7],
          },
        },
      }
  }
}

export interface InputProps extends Omit<TextInputProps, "style"> {
  children?: React.ReactNode
  variant?: Variant
  size?: "regular" | "compact"
  style?: ViewStyle
  disabled?: boolean
  ref?: ForwardedRef<TextInput>
}

function InputBase({ ref, children, variant = "primary", size = "regular", style, disabled, ...props }: InputProps) {
  const theme = useTheme()
  const v = getVariants(variant, theme)

  const [isFocused, setIsFocused] = useState(false)

  const state = useMemo(() => {
    if (disabled) return "disabled"
    if (isFocused) return "focused"
    return "default"
  }, [disabled, isFocused])

  const childArray = Children.toArray(children)
  const slotIndex = childArray.findIndex((child) => {
    // biome-ignore lint/suspicious/noDoubleEquals: has to check non-strict
    return (child as React.ReactElement).type.toString() == InputSlot.toString()
  })

  const sizeStyles = useMemo(() => {
    switch (size) {
      case "compact":
        return {
          height: constants.spacing[6],
          paddingLeft: slotIndex === 0 || slotIndex === -1 ? constants.spacing[1] : constants.spacing[0],
          paddingRight:
            slotIndex === childArray.length - 1 || slotIndex === -1 ? constants.spacing[1] : constants.spacing[0],
        }
      case "regular":
      default:
        return {
          height: constants.spacing[7],
          paddingLeft: slotIndex === 0 || slotIndex === -1 ? constants.spacing[2] : constants.spacing[1],
          paddingRight:
            slotIndex === childArray.length - 1 || slotIndex === -1 ? constants.spacing[2] : constants.spacing[1],
        }
    }
  }, [size, slotIndex, childArray.length])

  const dynamic = {
    paddingLeft: sizeStyles.paddingLeft,
    paddingRight: sizeStyles.paddingRight,
    height: sizeStyles.height,
  }

  const renderableInput = (
    <TextInput
      ref={ref}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      editable={!disabled}
      style={[
        {
          width: "100%",
          height: "100%",
          flex: 1,
          borderWidth: 0,
          outlineWidth: 0,
        },
        styles.text,
        v.text[state],
        {
          color: v.text[state]?.color || v.text.default.color || theme.grayScale[10],
        },
      ]}
      numberOfLines={1}
      {...props}
    />
  )

  return (
    <SlotContext.Provider value={renderableInput}>
      <Animated.View style={[styles.base, v.view[state], dynamic, style]}>
        <View style={styles.contentRow as ViewStyle}>{childArray.length === 0 ? renderableInput : children}</View>
      </Animated.View>
    </SlotContext.Provider>
  )
}

function InputSlot() {
  const Input = useContext(SlotContext)
  if (!Input) {
    throw new Error("Input.Slot must be used within an Input component")
  }
  return Input
}

type InputComponent = typeof InputBase & {
  Slot: typeof InputSlot
}

const KInput = InputBase as InputComponent
KInput.Slot = InputSlot
export { KInput }

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: constants.radii[2],
    gap: constants.spacing[2],
    transitionProperty: ["backgroundColor", "borderColor", "borderWidth"],
    transitionDuration: "200ms",
    transitionTimingFunction: "ease-out",
  } as ViewStyle,
  text: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.regular,
    lineHeight: constants.lineHeights[2],
    letterSpacing: constants.letterSpacings[2],
  } as TextStyle,
  contentRow: {
    flex: 1,
    width: "100%",
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: constants.spacing[1],
  } as ViewStyle,
})
