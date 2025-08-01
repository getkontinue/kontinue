import { SafeAreaView } from "react-native"

import { Stack } from "expo-router"

import { KModal } from "@/components/ui"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function AuthLayout() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Stack initialRouteName="index">
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="register-modal" options={KModal.Presentation} />
        <Stack.Screen name="select-host-modal" options={KModal.Presentation} />
      </Stack>
    </SafeAreaView>
  )
}
