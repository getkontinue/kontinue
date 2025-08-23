import { Platform } from "react-native"

import { Stack } from "expo-router"

import { useTabHeaderOptions } from "@/hooks/useTabHeaderOptions"

export const unstable_settings = {
  initialRouteName: "(tabs)",
}

export default function AppLayout() {
  const tabHeaderOptions = useTabHeaderOptions()

  return (
    <Stack initialRouteName="(tabs)">
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />

      <Stack.Screen
        name="search"
        options={{
          ...tabHeaderOptions,
          title: "Search",
        }}
      />
      <Stack.Screen
        name="workspaces"
        options={{
          ...tabHeaderOptions,
          title: "Workspaces",
        }}
      />
      <Stack.Screen
        name="preferences"
        options={Platform.select({
          web: {
            ...tabHeaderOptions,
            title: "Preferences",
          },
          default: {
            ...tabHeaderOptions,
            title: "Preferences",
          },
        })}
      />
    </Stack>
  )
}
