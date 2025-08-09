import { Stack } from "expo-router"

export default function NotificationsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="notifications"
        options={{
          title: "Notifications",
          headerShown: false, // Use the parent's header styling
        }}
      />
    </Stack>
  )
}
