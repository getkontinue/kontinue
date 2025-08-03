import { useHeaderHeight } from "@react-navigation/elements"
import { MaterialTopTabBar } from "@react-navigation/material-top-tabs"

import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function NoteTabLayout() {
  const headerHeight = useHeaderHeight()
  return (
    <MaterialTopTabs
      tabBar={(props) => {
        // tabBarBackground is not an original prop of MaterialTopTabBar
        // The underlying TabBar is patched to add the ability to set a background
        // @ts-ignore
        return <MaterialTopTabBar {...props} tabBarBackground={<BlurBackgroundView />} />
      }}
      screenOptions={{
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
      }}
    >
      <MaterialTopTabs.Screen
        name="index"
        options={{
          title: "Note",
        }}
      />
      <MaterialTopTabs.Screen
        name="details"
        options={{
          title: "Details",
        }}
      />
      <MaterialTopTabs.Screen
        name="media"
        options={{
          title: "Media",
        }}
      />
    </MaterialTopTabs>
  )
}
