import { KModal } from "@/components/ui"

import { TaskScreen as TaskScreenContent, type TaskScreenProps } from "./TaskScreen"

export function TaskScreen(props: TaskScreenProps) {
  return (
    <KModal>
      <TaskScreenContent {...props} />
    </KModal>
  )
}
