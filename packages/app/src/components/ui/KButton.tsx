import { type ForwardedRef, useMemo, useState } from "react"
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  type TextStyle,
  type View,
  type ViewStyle,
} from "react-native"

import type { StyleProps } from "react-native-reanimated"
import Animated from "react-native-reanimated"

import { constants } from "@/theme/constants"
import { TextContext } from "@/theme/contexts/TextContext"
import type { Theme } from "@/theme/contexts/ThemeContext"
import { useTheme } from "@/theme/useTheme"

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
          },
          pressed: {
            backgroundColor: theme.accentScaleAlpha[1],
            borderColor: theme.accentScale[7],
          },
          hovered: {
            backgroundColor: theme.accentScaleAlpha[1],
            borderColor: theme.accentScale[7],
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
            backgroundColor: "transparent",
            opacity: 0.5,
          },
          hovered: {
            backgroundColor: "transparent",
            opacity: 0.8,
          },
          disabled: {},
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

export interface KButtonProps extends PressableProps {
  children: React.ReactNode
  variant?: Variant
  loading?: boolean
  disabled?: boolean
  style?: ViewStyle
  size?: "regular" | "slot"
  align?: "center" | "left" | "right"
  ref?: ForwardedRef<View>
  icon?: boolean
}

export function KButton({
  ref,
  children,
  variant = "primary",
  size,
  style,
  disabled,
  loading,
  align,
  icon,
  ...props
}: KButtonProps) {
  const theme = useTheme()
  const v = getVariants(variant, theme)

  const [isHovered, setIsHovered] = useState(false)
  const [isPressed, setIsPressed] = useState(false)

  const state = useMemo(() => {
    if (disabled) return "disabled"
    if (isPressed) return "pressed"
    if (isHovered) return "hovered"
    return "default"
  }, [disabled, isPressed, isHovered])

  const dynamic: StyleProps = {
    minHeight: size === "slot" ? constants.spacing[6] : constants.spacing[7],
    height: size === "slot" ? constants.spacing[6] : constants.spacing[7],
    justifyContent: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
    opacity: loading ? 0.5 : 1,
    paddingHorizontal: icon ? 0 : constants.spacing[2],
  }

  const baseStyle = {
    ...styles.base,
    ...dynamic,
    ...(style || {}),
  }

  return (
    <TextContext.Provider
      value={{
        style: StyleSheet.flatten([styles.text, v.text[state] || v.text.default]),
        numberOfLines: 1,
        ellipsizeMode: "tail",
      }}
    >
      <Pressable
        ref={ref}
        onPressIn={() => setIsPressed(true)}
        onPressOut={() => setIsPressed(false)}
        onHoverIn={() => setIsHovered(true)}
        onHoverOut={() => setIsHovered(false)}
        disabled={disabled || loading || !props.onPress}
        role="button"
        tabIndex={0}
        {...props}
      >
        <Animated.View style={[baseStyle, v.view[state]]}>
          {loading ? null : children}
          <ActivityIndicator size="small" color={theme.accentContrast} style={{ display: loading ? "flex" : "none" }} />
        </Animated.View>
      </Pressable>
    </TextContext.Provider>
  )
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: constants.radii[2],
    paddingHorizontal: constants.spacing[2],
    gap: constants.spacing[2],
    borderWidth: constants.borderWidths.thin,
    borderColor: "transparent",
    transitionProperty: ["opacity", "backgroundColor"],
    transitionDuration: "200ms",
    transitionTimingFunction: "ease-out",
  },
  text: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.regular,
    lineHeight: constants.lineHeights[2],
    letterSpacing: constants.letterSpacings[2],
  },
})
