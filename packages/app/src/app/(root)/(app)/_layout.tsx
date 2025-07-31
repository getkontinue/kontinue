import { Platform, TouchableHighlight, TouchableOpacity, View } from "react-native"

import { router, Stack, useGlobalSearchParams } from "expo-router"

import { $api } from "@/api"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { KButton, KIcon, KLabel, KModal, KText } from "@/components/ui"

export const unstable_settings = {
  initialRouteName: "(drawer)",
}

type TaskNavigationButtonsProps = {
  taskId: string | undefined
}
function TaskNavigationButtons({ taskId }: TaskNavigationButtonsProps) {
  const tasksQuery = $api.useQuery("get", "/tasks")

  if (!tasksQuery.data || !taskId) return null

  const currentIndex = tasksQuery.data.findIndex((task) => task.id === taskId)
  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex < tasksQuery.data.length - 1

  const goToPrevious = () => {
    if (hasPrevious) {
      const previousTask = tasksQuery.data[currentIndex - 1]
      router.replace(`/tasks/${previousTask.id}`)
    }
  }

  const goToNext = () => {
    if (hasNext) {
      const nextTask = tasksQuery.data[currentIndex + 1]
      router.replace(`/tasks/${nextTask.id}`)
    }
  }

  return (
    <View style={{ flexDirection: "row" }}>
      <KButton variant="ghost" onPress={goToPrevious} disabled={!hasPrevious}>
        <KIcon name="chevron up" size="slot" color={!hasPrevious ? "#ccc" : "#000"} />
      </KButton>
      <KButton variant="ghost" onPress={goToNext} disabled={!hasNext}>
        <KIcon name="chevron down" size="slot" color={!hasNext ? "#ccc" : "#000"} />
      </KButton>
    </View>
  )
}

type ScreenProps = Parameters<typeof Stack.Screen>[0]["options"]

export default function AppLayout() {
  const { taskId } = useGlobalSearchParams<{ taskId?: string }>()

  const task = $api.useQuery("get", "/tasks/{id}", {
    params: { path: { id: taskId! } },
    enabled: !!taskId,
  })

  return (
    <Stack initialRouteName="(drawer)">
      <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />
      <Stack.Screen
        name="tasks/[taskId]"
        options={Platform.select({
          web: KModal.Presentation,
          default: {
            headerShown: true,
            headerTitle: () =>
              task.data?.completed ? (
                <TouchableOpacity onPress={() => {}}>
                  <KLabel variant="outline" size="slot">
                    <KIcon name="check" size="slot-slot" color="#4a4a4a" />
                    <KLabel.Slot>
                      <KText>Done</KText>
                    </KLabel.Slot>
                  </KLabel>
                </TouchableOpacity>
              ) : (
                <View />
              ),
            headerBackTitle: "Back",
            headerBackground: () => <BlurBackgroundView />,
            headerRight: () => <TaskNavigationButtons taskId={taskId} />,
            animation: "none",
          } as ScreenProps,
        })}
      />
    </Stack>
  )
}
