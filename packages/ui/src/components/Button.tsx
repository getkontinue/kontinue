import { forwardRef, useMemo, useState } from "react"
import { Pressable, type PressableProps, StyleSheet, type TextStyle, View, type ViewStyle } from "react-native"

import { AnimatedView } from "../animations/AnimatedView"
import { constants } from "../theme/constants"
import { TextContext } from "../theme/contexts/TextContext"
import type { Theme } from "../theme/contexts/ThemeContext"
import { useTheme } from "../theme/useTheme"

type ButtonVariant = {
  view: {
    default: ViewStyle
    pressed: ViewStyle
    hovered: ViewStyle
    disabled: ViewStyle
  }
  text: {
    default: TextStyle
    pressed?: TextStyle
    hovered?: TextStyle
    disabled?: TextStyle
  }
}

type Variant = "primary" | "soft" | "outline" | "ghost"

const getVariants = (variant: Variant, theme: Theme): ButtonVariant => {
  switch (variant) {
    case "primary":
      return {
        view: {
          default: {
            backgroundColor: theme.accentScale[8],
            borderColor: "transparent",
          },
          pressed: {
            backgroundColor: theme.accentScale[10],
          },
          hovered: {
            backgroundColor: theme.accentScale[9],
          },
          disabled: {
            backgroundColor: theme.grayScaleAlpha[5],
          },
        },
        text: {
          default: {
            color: theme.accentContrast,
          },
          disabled: {
            color: theme.grayScale[9],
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
          pressed: {
            backgroundColor: theme.accentScaleAlpha[6],
          },
          hovered: {
            backgroundColor: theme.accentScaleAlpha[5],
          },
          disabled: {
            backgroundColor: theme.grayScaleAlpha[2],
          },
        },
        text: {
          default: {
            color: theme.accentScale[9],
          },
          disabled: {
            color: theme.grayScale[7],
          },
        },
      }
    case "outline":
      return {
        view: {
          default: {
            backgroundColor: "transparent",
            borderColor: theme.accentScale[9],
            borderWidth: constants.borderWidths.thin,
          },
          pressed: {
            backgroundColor: theme.accentScaleAlpha[2],
          },
          hovered: {
            backgroundColor: theme.accentScaleAlpha[1],
          },
          disabled: {
            borderColor: theme.grayScale[4],
          },
        },
        text: {
          default: {
            color: theme.accentScale[9],
          },
          disabled: {
            color: theme.grayScaleAlpha[9],
          },
        },
      }
    case "ghost":
      return {
        view: {
          default: {
            backgroundColor: "transparent",
          },
          pressed: {
            backgroundColor: theme.accentScaleAlpha[2],
          },
          hovered: {
            backgroundColor: theme.accentScaleAlpha[1],
          },
          disabled: {
            borderColor: theme.grayScale[4],
          },
        },
        text: {
          default: {
            color: theme.accentScale[9],
          },
          disabled: {
            color: theme.grayScaleAlpha[9],
          },
        },
      }
  }
}

export interface ButtonProps extends PressableProps {
  children: React.ReactNode
  variant?: Variant
  icon?: boolean
  style?: ViewStyle
  size?: "regular" | "slot"
}

export const Button = forwardRef<View, ButtonProps>(
  ({ children, variant = "primary", icon, size, style, disabled, ...props }, ref) => {
    const theme = useTheme()
    const v = useMemo(() => getVariants(variant, theme), [variant, theme])

    const [isHovered, setIsHovered] = useState(false)
    const [isPressed, setIsPressed] = useState(false)

    const state = useMemo(() => {
      if (disabled) return "disabled"
      if (isPressed) return "pressed"
      if (isHovered) return "hovered"
      return "default"
    }, [disabled, isPressed, isHovered])

    const dynamic = {
      height: size === "slot" ? constants.spacing[5] : constants.spacing[6],
      paddingHorizontal: icon ? constants.spacing[1] : constants.spacing[2],
    }

    return (
      <TextContext.Provider
        value={{ style: [styles.text, v.text[state] || v.text.default], numberOfLines: 1, ellipsizeMode: "tail" }}
      >
        <Pressable
          ref={ref}
          onPressIn={() => setIsPressed(true)}
          onPressOut={() => setIsPressed(false)}
          onHoverIn={() => setIsHovered(true)}
          onHoverOut={() => setIsHovered(false)}
          disabled={disabled}
          accessibilityRole="button"
          {...props}
        >
          <AnimatedView
            statefulStyles={v.view}
            baseStyle={{ ...styles.base, ...dynamic, ...(style || {}) }}
            state={state}
          >
            <View style={styles.contentRow as ViewStyle}>{children}</View>
          </AnimatedView>
        </Pressable>
      </TextContext.Provider>
    )
  },
)

Button.displayName = "Button"

const styles = StyleSheet.create({
  base: {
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: constants.spacing[1],
  } as ViewStyle,
})
