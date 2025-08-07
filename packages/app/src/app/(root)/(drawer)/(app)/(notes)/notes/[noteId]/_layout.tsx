import { useCallback, useRef } from "react"
import { type LayoutRectangle, Text } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { MaterialTopTabBar } from "@react-navigation/material-top-tabs"
import { router, useGlobalSearchParams, useLocalSearchParams } from "expo-router"

import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { TopTabBarIndicator } from "@/components/TopTabBarIndicator"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function NoteTabLayout() {
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()
  const headerHeight = useHeaderHeight()

  const tabBarLabelFrames = useRef<Record<number, LayoutRectangle | null>>({})

  const tabBarLabel = useCallback(
    (index: number) => (props: { focused: boolean; color: string; children: string }) => {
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
