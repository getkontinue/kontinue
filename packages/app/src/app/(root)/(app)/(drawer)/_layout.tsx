import { Platform } from "react-native"

import { Drawer } from "expo-router/drawer"

export default function DrawerLayout() {
  return (
    <Drawer
      screenOptions={{
        headerShown: false,
        drawerType: Platform.select({
          web: "permanent",
          default: "slide",
        }),
      }}
    >
      <Drawer.Screen
        name="(tabs)"
        options={{
          drawerLabel: "Home",
          title: "overview",
        }}
      />
    </Drawer>
  )
}
