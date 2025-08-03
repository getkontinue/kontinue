import { Drawer } from "expo-router/drawer"

export const unstable_settings = {
  initialRouteName: "(app)",
}

export default function DrawerLayout() {
  return (
    <Drawer
      screenOptions={{
        headerShown: false,
        drawerType: "slide",
      }}
    >
      <Drawer.Screen
        name="(app)"
        options={{
          drawerLabel: "Home",
          title: "overview",
        }}
      />
    </Drawer>
  )
}
