import { Platform } from "react-native"

import { Stack } from "expo-router"

import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { KModal } from "@/components/ui"

export const unstable_settings = {
  initialRouteName: "(drawer)",
}

type ScreenProps = Parameters<typeof Stack.Screen>[0]["options"]
const MobilePresentation: ScreenProps = {
  headerShown: true,
  title: "Task",
  headerBackTitle: "Back",
  headerBackground: () => <BlurBackgroundView />,
}

export default function AppLayout() {
  return (
    <Stack initialRouteName="(drawer)">
      <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />
      <Stack.Screen
        name="tasks/[taskId]"
        options={Platform.select({
          web: KModal.Presentation,
          default: MobilePresentation,
        })}
      />
    </Stack>
  )
}
