import * as React from "react"
import { Animated, Easing, Platform, type StyleProp, StyleSheet, type ViewStyle } from "react-native"

export type GetTabWidth = (index: number) => number

type Route = {
  key: string
  icon?: string
  title?: string
  accessible?: boolean
  accessibilityLabel?: string
  testID?: string
}

export type Props<T extends Route> = {
  layout: {
    width: number
    height: number
  }
  position: Animated.AnimatedInterpolation<number>
  jumpTo: (key: string) => void
  navigationState: {
    index: number
    routes: T[]
  }
  getTabContainerWidth: GetTabWidth
  getTabWidth: GetTabWidth
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}

const useNativeDriver = Platform.OS !== "web"

function useAnimatedValue(initialValue: number) {
  const lazyRef = React.useRef<Animated.Value>(undefined)

  if (lazyRef.current === undefined) {
    lazyRef.current = new Animated.Value(initialValue)
  }

  return lazyRef.current as Animated.Value
}

const getTranslateX = (
  position: Animated.AnimatedInterpolation<number>,
  routes: Route[],
  getTabWidth: GetTabWidth,
  getTabContainerWidth: GetTabWidth,
) => {
  const inputRange = routes.map((_, i) => i)
  const widths = routes.map((_, i) => getTabContainerWidth(i))

  // every index contains widths at all previous indices
  const outputRange = routes.reduce<number[]>((acc, _, i) => {
    const tabWidth = getTabWidth(i)
    const tabContainerWidth = getTabContainerWidth(i - 1)

    if (i === 0) return [tabContainerWidth * 0.5 - tabWidth * 0.5]

    const leftOffset = widths.slice(0, i).reduce((sum, width) => sum + width, 0)
    return [...acc, leftOffset + tabContainerWidth * 0.5 - tabWidth * 0.5]
  }, [])

  const translateX = position.interpolate({
    inputRange,
    outputRange,
    extrapolate: "clamp",
  })

  return Animated.multiply(translateX, 1)
}

export function TopTabBarIndicator<T extends Route>({
  getTabWidth,
  getTabContainerWidth,
  layout,
  navigationState,
  position,
  style,
  children,
}: Props<T>) {
  const isIndicatorShown = React.useRef(false)

  const opacity = useAnimatedValue(0)

  const indicatorVisible =
    layout.width && navigationState.routes.slice(0, navigationState.index).every((_, r) => getTabWidth(r))

  React.useEffect(() => {
    const fadeInIndicator = () => {
      if (
        !isIndicatorShown.current &&
        // We should fade-in the indicator when we have widths for all the tab items
        indicatorVisible
      ) {
        isIndicatorShown.current = true

        Animated.timing(opacity, {
          toValue: 1,
          duration: 150,
          easing: Easing.in(Easing.linear),
          useNativeDriver,
        }).start()
      }
    }

    fadeInIndicator()

    return () => opacity.stopAnimation()
  }, [indicatorVisible, opacity])

  const { routes } = navigationState

  const transform = []

  if (layout.width) {
    const translateX = routes.length > 1 ? getTranslateX(position, routes, getTabWidth, getTabContainerWidth) : 0

    transform.push({ translateX })
  }

  const inputRange = routes.map((_, i) => i)
  const outputRange = inputRange.map(getTabWidth)

  transform.push(
    {
      scaleX:
        routes.length > 1
          ? position.interpolate({
              inputRange,
              outputRange,
              extrapolate: "clamp",
            })
          : outputRange[0],
    },
    { translateX: 0.5 },
  )

  const styleList: StyleProp<ViewStyle> = []

  const translateY = -8

  // scaleX doesn't work properly on chrome and opera for linux and android
  if (Platform.OS === "web") {
    styleList.push(
      { width: transform[1].scaleX },
      { left: transform[0].translateX },
      {
        transform: [{ translateY }],
      },
    )
  } else {
    transform.push({ translateY })
    styleList.push({ width: 1 }, { start: `${(100 / routes.length) * navigationState.index}%` }, { transform })
  }

  return <Animated.View style={[styles.indicator, styleList, { opacity }, style]}>{children}</Animated.View>
}

const styles = StyleSheet.create({
  indicator: {
    backgroundColor: "#ffeb3b",
    position: "absolute",
    start: 0,
    bottom: 0,
    end: 0,
    height: 3,
    borderRadius: 3,
  },
})
