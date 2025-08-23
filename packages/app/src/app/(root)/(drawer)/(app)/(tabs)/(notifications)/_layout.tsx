import { Stack } from "expo-router"

import { useTabHeaderOptions } from "@/hooks/useTabHeaderOptions"

export default function NotificationsLayout() {
  const tabHeaderOptions = useTabHeaderOptions()

  return (
    <Stack>
      <Stack.Screen
        name="notifications"
        options={{
          ...tabHeaderOptions,
          title: "Notifications",
        }}
      />
    </Stack>
  )
}
