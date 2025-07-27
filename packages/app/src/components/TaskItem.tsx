import { StyleSheet, View } from "react-native"

import { Link } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KCheckbox, KText } from "@/components/ui"
import { constants } from "@/theme"
import { mapItemIntoList, updateItemInList } from "@/util/array"

type TaskItemProps = {
  task: components["schemas"]["TaskResponse"]
}

export const TaskItem = ({ task }: TaskItemProps) => {
  const updateTaskMutation = $api.useMutation("put", `/tasks/{id}`, {
    onMutate: (payload) => {
      const taskOptions = $api.queryOptions("get", "/tasks")
      $api.setQueryData(taskOptions, updateItemInList(payload.body, "id", payload.params.path.id))
    },
    onSuccess: (data) => {
      const taskOptions = $api.queryOptions("get", "/tasks")
      $api.setQueryData(taskOptions, mapItemIntoList(data, "id"))
    },
  })

  return (
    <Link href={`/tasks/${task.id}`}>
      <View style={styles.task}>
        <KCheckbox
          checked={task.completed}
          onChange={(checked) =>
            updateTaskMutation.mutate({
              params: { path: { id: task.id } },
              body: { completed: checked },
            })
          }
        />
        <KText>{task.title}</KText>
      </View>
    </Link>
  )
}

const styles = StyleSheet.create({
  task: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: constants.spacing[2],
  },
})
