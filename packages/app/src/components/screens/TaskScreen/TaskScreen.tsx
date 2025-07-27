import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { RichText } from "@/components/RichText/RichText"
import { KCheckbox, KEditableText, KInput, KListItem, KListSection, KText } from "@/components/ui"
import { useDebounceFields } from "@/hooks/useDebounce"

type Task = components["schemas"]["TaskResponse"]

export type TaskScreenProps = {
  taskId: string
}

export function TaskScreen({ taskId }: TaskScreenProps) {
  const task = $api.useQuery("get", "/tasks/{id}", {
    params: { path: { id: taskId } },
  })
  const taskOptions = $api.queryOptions("get", "/tasks/{id}", {
    params: { path: { id: taskId } },
  })

  const updateTask = $api.useMutation("put", "/tasks/{id}", {
    onMutate: (variables) => {
      queryClient.cancelQueries({ queryKey: ["get", "/tasks/{id}"] })

      const update = variables.body as Partial<Task>

      $api.setQueryData(taskOptions, (prevData) => ({
        ...prevData,
        ...update,
      }))

      return { previousTask: task.data }
    },
    onSettled: () => {
      $api.invalidateQueries("get", "/tasks/{id}")
    },
  })

  const debouncedSave = useDebounceFields((changes: Record<string, any>) => {
    updateTask.mutate({
      params: { path: { id: taskId } },
      body: changes,
    })
  }, 1000)

  const queryOptions = $api.queryOptions("get", "/tasks/{id}", {
    params: { path: { id: taskId } },
  })
  queryOptions.queryKey

  const updateField = <T extends keyof Task>(field: T, value: NonNullable<Task[T]>) => {
    console.log(`Updating field ${field} with value:`, value)
    $api.setQueryData(queryOptions, (prevData) => ({
      ...prevData,
      [field]: value,
    }))
    debouncedSave({ [field]: value })
  }

  const updateDescription = (text: string, json: any) => {
    debouncedSave({
      description: text,
      description_json: json,
    })
  }

  if (task.isLoading) {
    return (
      <View style={styles.container}>
        <KText>Loading...</KText>
      </View>
    )
  }

  const currentTitle = task.data?.title || ""
  const currentPriority = task.data?.priority || ""
  const currentCompleted = task.data?.completed || false
  const currentStartDate = task.data?.start_date || ""
  const currentEndDate = task.data?.end_date || ""

  return (
    <View style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 70}
      >
        <ScrollView style={styles.container}>
          <View style={styles.titleContainer}>
            <KEditableText
              defaultValue={currentTitle}
              onChangeText={(text) => updateField("title", text)}
              placeholder="Task title"
              style={styles.titleWrapper}
              textStyle={styles.titleText}
            />
          </View>

          <KListSection title="Details">
            <KListItem title="Priority" isLast={false}>
              <KInput
                defaultValue={currentPriority}
                onChangeText={(text) => updateField("priority", text)}
                placeholder="Priority"
                variant="ghost"
                style={styles.inlineInput}
                size="compact"
              />
            </KListItem>

            <KListItem title="Status" isLast={true}>
              <View style={styles.checkboxContainer}>
                <KCheckbox checked={currentCompleted} onChange={(checked) => updateField("completed", checked)} />
                <KText style={styles.statusLabel}>Completed</KText>
              </View>
            </KListItem>
          </KListSection>

          <KListSection title="Dates">
            <KListItem title="Start Date" isLast={false}>
              <KInput
                defaultValue={currentStartDate || ""}
                onChangeText={(text) => updateField("start_date", text)}
                placeholder="YYYY-MM-DD"
                variant="ghost"
                style={styles.inlineInput}
                size="compact"
              />
            </KListItem>

            <KListItem title="End Date" isLast={true}>
              <KInput
                defaultValue={currentEndDate || ""}
                onChangeText={(text) => updateField("end_date", text)}
                placeholder="YYYY-MM-DD"
                variant="ghost"
                style={styles.inlineInput}
                size="compact"
              />
            </KListItem>
          </KListSection>

          <KListSection title="Description">
            <View style={styles.descriptionContainer}>
              <RichText
                initialText={task.data?.description ?? ""}
                initialContent={task.data?.description_json ?? {}}
                onChange={(state) => {
                  updateDescription(state.text, state.json)
                }}
              />
            </View>
          </KListSection>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  titleContainer: {
    marginBottom: 32,
    paddingHorizontal: 4,
  },
  titleWrapper: {
    minHeight: 40,
    justifyContent: "center",
  },
  titleText: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#000000",
    lineHeight: 34,
  },
  inlineInput: {
    flex: 1,
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusLabel: {
    fontSize: 16,
    color: "#6B7280",
    marginLeft: 8,
  },
  descriptionContainer: {
    minHeight: 200,
    paddingHorizontal: 12,
  },
})
