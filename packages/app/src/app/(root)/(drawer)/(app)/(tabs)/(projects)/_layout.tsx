import { Stack } from "expo-router"

export default function ProjectsLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="projects/index"
        options={{
          title: "Projects",
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="projects/[projectId]"
        options={{
          title: "Edit Project",
          headerShown: true,
        }}
      />
    </Stack>
  )
}
