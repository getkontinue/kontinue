import { useLocalSearchParams } from "expo-router"

import { TaskScreen } from "@/components/screens/TaskScreen"

export default function EditTaskScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>()

  return <TaskScreen taskId={taskId} />
}
