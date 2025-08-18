import { useState } from "react"
import { type LayoutRectangle, Text } from "react-native"

import { MaterialTopTabBar } from "@react-navigation/material-top-tabs"
import { router, useGlobalSearchParams } from "expo-router"

import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { DesktopSidebarLayout } from "@/components/DesktopSidebarLayout"
import { TopTabBarIndicator } from "@/components/TopTabBarIndicator"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"
import { getLayout, select } from "@/util/display"

import HomeScreen from "../../../(tabs)/(home)"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function NoteTabLayout() {
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()
  const scrollInsets = usePlatformScrollInsets()
  const layout = getLayout()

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

  const topTabs = (
    <MaterialTopTabs
      tabBar={(props) => {
        return (
          <MaterialTopTabBar
            {...props}
            jumpTo={(key) => {
              const page = key.split("-")[0]
              if (page === "index") {
                router.push(`/notes/${noteId}`)
              } else {
                router.push(`/notes/${noteId}/${page}`)
              }
            }}
            // tabBarBackground is not an original prop of MaterialTopTabBar
            // The underlying TabBar is patched to add the ability to set a background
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

  if (layout === "mobile") {
    return topTabs
  }

  return (
    <DesktopSidebarLayout>
      <HomeScreen />
      {topTabs}
    </DesktopSidebarLayout>
  )
}
