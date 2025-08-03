import { useHeaderHeight } from "@react-navigation/elements"

import { KIcon } from "@/components/ui"
import { MaterialTopTabs } from "@/layouts/MaterialTopTabs"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function NoteTabLayout() {
  return (
    <MaterialTopTabs
      screenOptions={{
        tabBarStyle: {
          elevation: 0,
          backgroundColor: "transparent",
          marginTop: -5,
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
    </MaterialTopTabs>
  )
}
