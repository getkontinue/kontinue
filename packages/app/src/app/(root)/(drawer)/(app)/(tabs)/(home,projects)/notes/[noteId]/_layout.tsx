import { useState } from "react"
import { Dimensions, type LayoutRectangle, Text, View } from "react-native"

import { MaterialTopTabBar } from "@react-navigation/material-top-tabs"
import { router, useGlobalSearchParams, useLocalSearchParams, usePathname } from "expo-router"

import { $api } from "@/api"
import { notesParams } from "@/api/queries"
import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { DesktopSidebarLayout } from "@/components/DesktopSidebarLayout"
import { TopTabBarIndicator } from "@/components/TopTabBarIndicator"
import type { Pagination } from "@/hooks/usePaginatedData"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"
import { getLayout, select } from "@/util/display"

import HomeScreen from "../../../(home)/index"

const { width } = Dimensions.get("window")

export const unstable_settings = {
  initialRouteName: "index",
}

export default function NoteTabLayout() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>()
  const { projectId } = useGlobalSearchParams<{ projectId: string }>()
  const pathname = usePathname()
  const scrollInsets = usePlatformScrollInsets()
  const layout = getLayout()

  const paginatedNoteQuery = $api.useInfiniteQuery("get", "/notes", notesParams("", projectId), {
    pageParamName: "page",
    initialPageParam: 1,
    getNextPageParam: (lastPage: Pagination) => {
      if (!lastPage.next_page_available) return undefined
      return lastPage.page + 1
    },
  })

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
      initialLayout={{ width }}
      tabBar={(props) => {
        return (
          <MaterialTopTabBar
            {...props}
            jumpTo={(key) => {
              const route = props.state.routes.find((route) => route.key === key)
              if (!route) {
                return
              }

              let nextPath = `/notes/${noteId}`
              if (route.name !== "index") {
                nextPath = `${nextPath}/${route.name}`
              }
              if (pathname === nextPath) {
                return
              }

              router.push({
                // @ts-ignore
                pathname: nextPath,
                params: {
                  projectId,
                },
              })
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
          lazy: true,
        }}
      />
      <MaterialTopTabs.Screen
        name="media"
        options={{
          title: "Media",
          tabBarLabel: tabBarLabel(2),
          lazy: true,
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
