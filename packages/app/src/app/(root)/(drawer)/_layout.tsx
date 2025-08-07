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
          headerShown: true,
          drawerType: "slide",
        }}
        drawerContent={DrawerContent}
      >
        <Drawer.Screen
          name="(app)"
          options={{
            headerShown: false,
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
