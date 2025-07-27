import { useEffect, useRef, useState } from "react"
import type { ViewStyle } from "react-native"

import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

type AnimatableViewStyle<S extends string> = {
  default: ViewStyle
} & {
  [key in S]: ViewStyle
}

type ViewStyleKeys = keyof ViewStyle & string

type AnimatedViewProps<S extends string> = {
  statefulStyles: AnimatableViewStyle<S>
  baseStyle?: ViewStyle
  state?: S | "default"
  children?: React.ReactNode
}

const animateableValues: Record<string, "value" | "color"> = {
  opacity: "value",
  borderWidth: "value",
  height: "value",
  width: "value",
  backgroundColor: "color",
  borderColor: "color",
}

export function AnimatedView<S extends string>({
  statefulStyles,
  state = "default" as S,
  baseStyle,
  children,
}: AnimatedViewProps<S | "default">) {
  const [animatingFrom, setAnimatingFrom] = useState(state)
  const [animatingTo, setAnimatingToState] = useState(state)
  const stateTransition = useSharedValue(0)
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    if (animatingTo === state) {
      return
    }

    if (animatingFrom === state) {
      setAnimatingFrom(animatingTo)
      return
    }

    setAnimatingToState(state)
    cancelAnimation(stateTransition)
    stateTransition.value = withTiming(1, { duration: 200, easing: Easing.inOut(Easing.quad) })

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }
    timeoutRef.current = setTimeout(() => {
      setAnimatingFrom(state)
      stateTransition.value = 0
      timeoutRef.current = null
    }, 200)
  }, [state, animatingTo, animatingFrom, stateTransition])

  const animatedStyle = useAnimatedStyle(() => {
    const currentStyle = {
      ...(baseStyle || {}),
      ...((statefulStyles[animatingFrom] || statefulStyles.default) as ViewStyle),
    }
    const nextStyle = statefulStyles[animatingTo]

    const animatingStyle: Partial<Record<ViewStyleKeys, any>> = {}
    for (const key in currentStyle) {
      const viewKey = key as ViewStyleKeys
      if (animateableValues[viewKey]) {
        const nextOrDefault = nextStyle[viewKey] ?? statefulStyles.default[viewKey] ?? baseStyle?.[viewKey]

        const animationType = animateableValues[viewKey]
        if (animationType === "value") {
          animatingStyle[viewKey] = interpolate(
            stateTransition.value,
            [0, 1],
            [Number(currentStyle[viewKey]), Number(nextOrDefault)],
          )
        } else if (animationType === "color") {
          animatingStyle[viewKey] = interpolateColor(
            stateTransition.value,
            [0, 1],
            [currentStyle[viewKey] as string, nextOrDefault as string],
          )
        }
      } else {
        animatingStyle[viewKey] = currentStyle[viewKey]
      }
    }
    return animatingStyle
  })

  return <Animated.View style={[statefulStyles.default, animatedStyle]}>{children}</Animated.View>
}
