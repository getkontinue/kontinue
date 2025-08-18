import { Dimensions, Platform } from "react-native"

import { Drawer } from "expo-router/drawer"
import { View } from "lucide-react-native"

import { DrawerContent } from "@/components/DrawerContent"
import { RichText } from "@/components/RichText/RichText"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "(app)",
}

const { width } = Dimensions.get("window")

export const SidebarWidth = 275

export default function DrawerLayout() {
  return (
    <>
      <Drawer
        screenOptions={{
          headerShown: false,
          drawerStyle: {
            width: select({
              mobile: width * 0.75,
              desktop: SidebarWidth,
            }),
          },
          drawerType: Platform.select({
            web: "permanent",
            default: "slide",
          }),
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
      </Drawer>
      {Platform.OS === "ios" || Platform.OS === "android" ? (
        <View style={{ position: "absolute", left: -10000, top: -10000, height: 500, width: 500 }}>
          <RichText />
        </View>
      ) : null}
    </>
  )
}
