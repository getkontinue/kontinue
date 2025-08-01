import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { MediaGallery } from "@/components/MediaGallery"
import { MediaUpload } from "@/components/MediaUpload"
import { type PriorityOption, PriorityPicker } from "@/components/PriorityPicker"
import { RichText } from "@/components/RichText/RichText"
import { KCheckbox, KEditableText, KInput, KListItem, KListSection, KText } from "@/components/ui"
import { KDatePicker } from "@/components/ui/KDatePicker"
import { useDebounceFields } from "@/hooks/useDebounce"

type Task = components["schemas"]["TaskResponse"]
type TaskMediaResponse = components["schemas"]["TaskMediaResponse"]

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

  const taskMedia = $api.useQuery("get", "/tasks/{id}/media", {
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

  const generateSignedUploadUrl = $api.useMutation("post", "/tasks/{id}/media/signed-upload")

  const finishUpload = $api.useMutation("post", "/uploads/finish/{id}")

  const deleteMedia = $api.useMutation("delete", "/tasks/{id}/media/{media_id}", {
    onSuccess: () => {
      $api.invalidateQueries("get", "/tasks/{id}/media")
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

  const handleMediaUpload = async (file: { uri: string; type: string; name: string; size: number }) => {
    try {
      // Step 1: Generate signed upload URL
      const signedUrlResponse = await generateSignedUploadUrl.mutateAsync({
        params: { path: { id: taskId } },
        body: {
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
        },
      })

      // Step 2: Upload file to signed URL
      const fileResponse = await fetch(file.uri)
      const fileBlob = await fileResponse.blob()

      const uploadResponse = await fetch(signedUrlResponse.upload_url, {
        method: signedUrlResponse.method,
        headers: signedUrlResponse.headers,
        body: fileBlob,
      })

      if (!uploadResponse.ok) {
        const text = await uploadResponse.text()
        throw new Error(`Upload failed: ${text}`)
      }

      await finishUpload.mutateAsync({
        params: { path: { id: signedUrlResponse.media_id } },
      })

      // Invalidate queries to refresh the media list
      $api.invalidateQueries("get", "/tasks/{id}/media")
    } catch (error) {
      console.error("Failed to upload media:", error)
      throw error
    }
  }

  const handleMediaDelete = async (mediaId: string) => {
    try {
      await deleteMedia.mutateAsync({
        params: { path: { id: taskId, media_id: mediaId } },
      })
    } catch (error) {
      console.error("Failed to delete media:", error)
    }
  }

  const handleMediaPress = (media: TaskMediaResponse) => {
    // TODO: Implement media preview/download
    console.log("Media pressed:", media)
  }

  if (task.isLoading) {
    return (
      <View style={styles.container}>
        <KText>Loading...</KText>
      </View>
    )
  }

  const currentTitle = task.data?.title || ""
  const currentCompleted = task.data?.completed || false
  const currentEndDate = task.data?.end_date || ""

  return (
    <View style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 70}
      >
        <ScrollView style={styles.container} contentContainerStyle={{ gap: 16 }}>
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
            <KListItem>
              <KText>Priority</KText>
              <PriorityPicker variant="ghost" size="slot" priority={task.data?.priority as PriorityOption} />
            </KListItem>

            <KListItem>
              <KText>Status</KText>
              <View style={styles.checkboxContainer}>
                <KCheckbox checked={currentCompleted} onChange={(checked) => updateField("completed", checked)} />
                <KText style={styles.statusLabel}>Completed</KText>
              </View>
            </KListItem>
          </KListSection>

          <KListSection title="Dates">
            <KListItem>
              <KText>Start Date</KText>
              <KDatePicker trigger={<KText>Select start date</KText>} />
            </KListItem>

            <KListItem>
              <KText>End Date</KText>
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

          <KListSection title="Media">
            <View style={styles.mediaContainer}>
              <MediaUpload onUpload={handleMediaUpload} disabled={generateSignedUploadUrl.isPending} />
              {taskMedia.data && (
                <MediaGallery
                  media={taskMedia.data}
                  onDeleteMedia={handleMediaDelete}
                  onMediaPress={handleMediaPress}
                />
              )}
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
  mediaContainer: {
    paddingHorizontal: 12,
    gap: 16,
  },
})
