import { useCallback, useRef } from "react"
import { Animated, type LayoutRectangle, Text } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { MaterialTopTabBar } from "@react-navigation/material-top-tabs"
import type { LocaleDirection } from "@react-navigation/native"
import type { Route } from "expo-router"

import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { TopTabBarIndicator } from "@/components/TopTabBarIndicator"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"
import { useTheme } from "@/theme"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "index",
}

const getTranslateX = (
  position: Animated.AnimatedInterpolation<number>,
  routes: Route[],
  getTabWidth: (index: number) => number,
) => {
  const inputRange = routes.map((_, i) => i)

  // every index contains widths at all previous indices
  const outputRange = routes.reduce<number[]>((acc, _, i) => {
    if (i === 0) return [0]
    return [...acc, acc[i - 1] + getTabWidth(i - 1)]
  }, [])

  const translateX = position.interpolate({
    inputRange,
    outputRange,
    extrapolate: "clamp",
  })

  return Animated.multiply(translateX, 1)
}

export default function NoteTabLayout() {
  const theme = useTheme()
  const headerHeight = useHeaderHeight()

  const tabBarLabelFrames = useRef<Record<number, LayoutRectangle | null>>({})

  const tabBarLabel = useCallback(
    (index: number) => (props) => {
      return (
        <Text
          onLayout={(e) => {
            tabBarLabelFrames.current[index] = e.nativeEvent.layout
          }}
          style={{ color: props.color }}
        >
          {props.children}
        </Text>
      )
    },
    [],
  )

  return (
    <MaterialTopTabs
      tabBar={(props) => {
        // tabBarBackground is not an original prop of MaterialTopTabBar
        // The underlying TabBar is patched to add the ability to set a background
        // @ts-ignore
        return <MaterialTopTabBar {...props} tabBarBackground={<BlurBackgroundView />} />
      }}
      screenOptions={{
        swipeEnabled: select({
          desktop: false,
          mobile: true,
        }),
        tabBarStyle: {
          paddingTop: select({
            desktop: 0,
            mobile: headerHeight,
          }),
          backgroundColor: "transparent",
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
        },
        tabBarIndicator: (props) => {
          const getTabWidth = (index: number) => {
            const labelFrame = tabBarLabelFrames.current[index]
            if (!labelFrame) return 0
            return labelFrame.width + 10 // add some padding
          }

          return (
            <TopTabBarIndicator
              {...props}
              getTabContainerWidth={props.getTabWidth}
              getTabWidth={getTabWidth}
              navigationState={props.state}
            />
          )
        },
      }}
    >
      <MaterialTopTabs.Screen
        name="index"
        options={{
          title: "Note",
          tabBarLabel: tabBarLabel(0),
        }}
      />
      <MaterialTopTabs.Screen
        name="details"
        options={{
          title: "Details",
          tabBarLabel: tabBarLabel(1),
        }}
      />
      <MaterialTopTabs.Screen
        name="media"
        options={{
          title: "Media",
          tabBarLabel: tabBarLabel(2),
        }}
      />
    </MaterialTopTabs>
  )
}
