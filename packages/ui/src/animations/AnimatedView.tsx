import { useRef } from "react"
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
  children: React.ReactNode
}

const animateableValues: Record<string, "value" | "color"> = {
  opacity: "value",
  borderWidth: "value",
  backgroundColor: "color",
  borderColor: "color",
}

export const AnimatedView = <S extends string>({
  statefulStyles,
  state = "default" as S,
  baseStyle,
  children,
}: AnimatedViewProps<S | "default">) => {
  const nextState = useRef(state)
  const currentState = useRef(state)
  const stateTransition = useSharedValue(0)

  const nextStyle = statefulStyles[state]

  const animatedStyle = useAnimatedStyle(() => {
    if (nextState.current !== state) {
      cancelAnimation(stateTransition)
      if (currentState.current === state) {
        currentState.current = nextState.current
      }

      nextState.current = state
      stateTransition.value = withTiming(1, { duration: 200, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (finished) {
          stateTransition.value = 0
          currentState.current = state
        }
      })
    }

    const currentStyle = {
      ...(baseStyle || {}),
      ...((statefulStyles[currentState.current] || statefulStyles.default) as ViewStyle),
    }

    const animatingStyle: Partial<Record<ViewStyleKeys, any>> = {}
    for (const key in currentStyle) {
      const viewKey = key as ViewStyleKeys
      if (animateableValues[viewKey]) {
        const nextOrDefault = nextStyle[viewKey] || statefulStyles.default[viewKey] || baseStyle?.[viewKey]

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
