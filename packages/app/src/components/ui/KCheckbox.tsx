import { useMemo, useState } from "react"
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native"

import { constants, useTheme } from "@/theme"

import { AnimatedView } from "./AnimatedView"

type KCheckboxProps = {
  checked?: boolean
  onChange?: (checked: boolean) => void
  style?: object
  disabled?: boolean
  size?: number
}

type KCheckboxVariant = {
  default: ViewStyle
  pressed: ViewStyle
  hovered: ViewStyle
  disabled: ViewStyle
}

export function KCheckbox({ checked, disabled, onChange, style, size = constants.spacing[5] }: KCheckboxProps) {
  const theme = useTheme()

  const v = useMemo(
    () => ({
      defaultChecked: {
        backgroundColor: theme.accentScale[7],
        height: size - 8,
        width: size - 8,
        opacity: 1,
      },
      pressedChecked: {
        backgroundColor: theme.accentScale[7],
        height: size - 10,
        width: size - 10,
      },
      hoveredChecked: {
        backgroundColor: theme.accentScale[7],
        height: size - 8,
        width: size - 8,
      },
      disabledChecked: {
        backgroundColor: theme.accentScaleAlpha[6],
        height: size - 8,
        width: size - 8,
      },
      default: {
        backgroundColor: theme.accentScale[7],
        height: 0,
        width: 0,
        opacity: 1,
      },
      pressed: {
        backgroundColor: theme.accentScale[7],
        height: 8,
        width: 8,
      },
      hovered: {
        backgroundColor: theme.accentScale[7],
        height: 0,
        width: 0,
      },
      disabled: {
        backgroundColor: theme.accentScaleAlpha[6],
        height: 0,
        width: 0,
      },
    }),
    [theme, size],
  )

  const [isPressed, setIsPressed] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const state = useMemo(() => {
    if (disabled) return "disabled"
    if (isPressed) return "pressed"
    if (isHovered) return "hovered"
    return "default"
  }, [disabled, isPressed, isHovered])

  const checkedState = useMemo(() => (checked ? `${state}Checked` : state), [checked, state])

  const baseStyle = useMemo(() => {
    return {
      ...styles.base,
      ...(style || {}),
    }
  }, [style])

  return (
    <Pressable
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      onPress={() => {
        onChange?.(!checked)
      }}
      onHoverIn={() => setIsHovered(true)}
      onHoverOut={() => setIsHovered(false)}
      disabled={disabled}
      role="checkbox"
      hitSlop={6}
    >
      <View
        style={[
          styles.checkbox,
          { width: size, height: size, borderColor: disabled ? theme.accentScaleAlpha[6] : v[state].backgroundColor },
          style,
        ]}
      >
        <AnimatedView statefulStyles={v} baseStyle={baseStyle} state={checkedState} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  checkbox: {
    borderWidth: 2,
    padding: 2,
    borderRadius: "50%",
    justifyContent: "center",
    alignItems: "center",
  },
  base: {
    borderRadius: 10,
  },
})
