import { Platform } from "react-native"

import { Drawer } from "expo-router/drawer"
import { View } from "lucide-react-native"

import { DrawerContent } from "@/components/DrawerContent"
import { RichText } from "@/components/RichText/RichText"

export const unstable_settings = {
  initialRouteName: "(app)",
}

export default function DrawerLayout() {
  return (
    <>
      <Drawer
        screenOptions={{
          headerShown: false,
          drawerType: "slide",
        }}
        drawerContent={DrawerContent}
      >
        <Drawer.Screen
          name="(app)"
          options={{
            drawerLabel: "Home",
            title: "overview",
          }}
        />
        <Drawer.Screen
          name="(app)/search"
          options={{
            drawerLabel: "Search",
            title: "Search",
          }}
        />
        <Drawer.Screen
          name="(app)/workspaces"
          options={{
            drawerLabel: "Workspaces",
            title: "Workspaces",
          }}
        />
      </Drawer>
      {Platform.OS === "ios" || Platform.OS === "android" ? (
        <View style={{ position: "absolute", left: -10000, top: -10000, height: 500, width: 500 }}>
          <RichText />
        </View>
      ) : null}
    </>
  )
}
