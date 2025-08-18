import { useRef, useState } from "react"
import { type LayoutRectangle, Text } from "react-native"

import { MaterialTopTabBar } from "@react-navigation/material-top-tabs"
import { router } from "expo-router"

import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { TopTabBarIndicator } from "@/components/TopTabBarIndicator"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function UserTabLayout() {
  const scrollInsets = usePlatformScrollInsets()

  const [tabBarLabelFrames, setTabBarLabelFrames] = useState<Record<number, LayoutRectangle | null>>({})

  const tabBarLabel = (index: number) => (props: { focused: boolean; color: string; children: string }) => {
    return (
      <Text
        onLayout={(e) => {
          const layout = e.nativeEvent.layout
          setTabBarLabelFrames((prev) => ({
            ...prev,
            [index]: layout,
          }))
        }}
        style={{ color: props.color }}
      >
        {props.children}
      </Text>
    )
  }

  const getTabWidth = (index: number) => {
    const labelFrame = tabBarLabelFrames[index]
    if (!labelFrame) return 0
    return labelFrame.width
  }

  return (
    <MaterialTopTabs
      tabBar={(props) => {
        return (
          <MaterialTopTabBar
            {...props}
            jumpTo={(key) => {
              const page = key.split("-")[0] as "index" | "appearance"
              if (page === "index") {
                router.push(`/preferences`)
              } else {
                router.push(`/preferences/${page}`)
              }
            }}
            // @ts-ignore
            tabBarBackground={<BlurBackgroundView />}
          />
        )
      }}
      screenOptions={{
        swipeEnabled: select({
          desktop: false,
          mobile: true,
        }),
        tabBarStyle: {
          paddingTop: scrollInsets.top,
          backgroundColor: "transparent",
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
        },
        tabBarIndicator: (props) => {
          return (
            <TopTabBarIndicator
              {...props}
              getTabContainerWidth={props.getTabWidth}
              getTabWidth={getTabWidth}
              navigationState={props.state}
              padding={10}
            />
          )
        },
      }}
    >
      <MaterialTopTabs.Screen
        name="index"
        options={{
          title: "User",
          tabBarLabel: tabBarLabel(0),
        }}
      />
      <MaterialTopTabs.Screen
        name="appearance"
        options={{
          title: "Appearance",
          tabBarLabel: tabBarLabel(1),
        }}
      />
    </MaterialTopTabs>
  )
}
