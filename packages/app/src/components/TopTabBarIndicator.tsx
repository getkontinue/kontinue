import { Animated, Platform, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native"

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
  padding?: number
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

  return translateX
}

export function TopTabBarIndicator<T extends Route>({
  getTabWidth,
  getTabContainerWidth,
  layout,
  navigationState,
  position,
  style,
  children,
  padding = 0,
}: Props<T>) {
  const { routes } = navigationState

  if (!layout.width) {
    return null
  }
  const firstTabWidth = getTabWidth(0)
  if (!firstTabWidth) {
    return null
  }

  const pxAdjust = 2
  const borderWidth = Platform.select({
    web: 0,
    default: 10 - pxAdjust,
  })

  const getTabWithPadding = (index: number) => getTabWidth(index) + padding - borderWidth
  const translateX = getTranslateX(position, routes, getTabWithPadding, getTabContainerWidth)

  const inputRange = routes.map((_, i) => i)
  const outputRange = inputRange.map(getTabWithPadding)

  const width = position.interpolate({
    inputRange,
    outputRange,
    extrapolate: "clamp",
  })

  const translateY = -9

  // scaleX doesn't work properly on chrome and opera for linux and android
  if (Platform.OS === "web") {
    return (
      <Animated.View
        style={[
          styles.indicator,
          { borderRadius: 1.5 },
          [{ width: width }, { left: translateX }, { transform: [{ translateY }] }],
          style,
        ]}
      >
        {children}
      </Animated.View>
    )
  }

  // Border radius cannot be applied as part of scaleX because otherwise the radius itself will be scaled
  // We render the border radius as two separate views which get moved independently
  return (
    <Animated.View
      style={[
        styles.indicator,
        [
          { flexDirection: "row", marginLeft: -(padding - pxAdjust) / 2 },
          { transform: [{ translateX }, { translateY }] },
        ],
      ]}
    >
      <View style={[style, { width: 5, height: 3, borderTopLeftRadius: 1.5, borderBottomLeftRadius: 1.5 }]} />
      <Animated.View
        style={[{ width: 1, marginLeft: -1 }, [{ transform: [{ scaleX: width }, { translateX: 0.5 }] }], style]}
      />
      <Animated.View
        style={[
          style,
          { marginLeft: -1, width: 5, height: 3, borderTopRightRadius: 1.5, borderBottomRightRadius: 1.5 },
          { transform: [{ translateX: width }] },
        ]}
      />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  indicator: {
    position: "absolute",
    width: 0,
    height: 3,
    bottom: 0,
    start: 0,
    end: 0,
  },
})
