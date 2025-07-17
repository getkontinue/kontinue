import { Children, createContext, type FC, forwardRef, type ReactNode, useContext, useMemo, useState } from "react"
import { StyleSheet, TextInput, type TextInputProps, type TextStyle, View, type ViewStyle } from "react-native"

import { AnimatedView } from "../animations/AnimatedView"
import { constants } from "../theme/constants"
import type { Theme } from "../theme/contexts/ThemeContext"
import { useTheme } from "../theme/useTheme"

const SlotContext = createContext<ReactNode | null>(null)

type InputVariant = {
  view: {
    default: ViewStyle
    focused: ViewStyle
    disabled: ViewStyle
  }
  text: {
    default: TextStyle
    focused?: TextStyle
    disabled?: TextStyle
  }
}

type Variant = "primary" | "soft"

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
          },
          disabled: {
            backgroundColor: theme.grayScaleAlpha[5],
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
            backgroundColor: theme.accentScaleAlpha[3],
            borderColor: "transparent",
          },
          focused: {
            backgroundColor: theme.accentScaleAlpha[4],
          },
          disabled: {
            backgroundColor: theme.grayScaleAlpha[2],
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

export interface InputProps extends TextInputProps {
  children?: React.ReactNode
  variant?: Variant
  style?: ViewStyle
  disabled?: boolean
}

const InputBase = forwardRef<TextInput, InputProps>(
  ({ children, variant = "primary", style, disabled, ...props }, ref) => {
    const theme = useTheme()
    const v = useMemo(() => getVariants(variant, theme), [variant, theme])

    const [isFocused, setIsFocused] = useState(false)

    const state = useMemo(() => {
      if (disabled) return "disabled"
      if (isFocused) return "focused"
      return "default"
    }, [disabled, isFocused])

    const childArray = Children.toArray(children)
    const slotIndex = childArray.findIndex((child) => {
      // @ts-ignore
      return (child as React.ReactElement).type === InputSlot
    })

    const dynamic = {
      paddingLeft: slotIndex === 0 ? 0 : constants.spacing[1],
      paddingRight: slotIndex === childArray.length - 1 ? 0 : constants.spacing[1],
    }

    const renderableInput = (
      <TextInput
        ref={ref}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={{
          width: "100%",
          height: "100%",
          flex: 1,
          borderWidth: 0,
          outlineWidth: 0,
          ...v.text[state],
        }}
        {...props}
      />
    )

    return (
      <SlotContext.Provider value={renderableInput}>
        <AnimatedView
          statefulStyles={v.view}
          baseStyle={{ ...styles.base, ...dynamic, ...(style || {}) }}
          state={state}
        >
          <View style={styles.contentRow as ViewStyle}>{childArray.length === 0 ? renderableInput : children}</View>
        </AnimatedView>
      </SlotContext.Provider>
    )
  },
)
InputBase.displayName = "Input"

const InputSlot: FC = () => {
  const Input = useContext(SlotContext)
  if (!Input) {
    throw new Error("Input.Slot must be used within an Input component")
  }
  return Input
}

type InputComponent = typeof InputBase & {
  Slot: typeof InputSlot
}

const Input = InputBase as InputComponent
Input.Slot = InputSlot
export { Input }

const styles = StyleSheet.create({
  base: {
    height: constants.spacing[6],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: constants.radii[2],
    gap: constants.spacing[2],
  } as ViewStyle,
  text: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.regular,
    lineHeight: constants.lineHeights[2],
    letterSpacing: constants.letterSpacings[2],
  } as TextStyle,
  contentRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: constants.spacing[1],
  } as ViewStyle,
})
