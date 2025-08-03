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
import { updateItemInList } from "@/util/array"

type Note = components["schemas"]["NoteResponse"]
type NoteMediaResponse = components["schemas"]["NoteMediaResponse"]

export type NoteScreenProps = {
  noteId: string
}

export function NoteScreen({ noteId }: NoteScreenProps) {
  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId } },
  })
  const noteOptions = $api.queryOptions("get", "/notes/{id}", {
    params: { path: { id: noteId } },
  })
  const noteMedia = $api.useQuery("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })

  const notesOptions = $api.queryOptions("get", "/notes")
  const noteMediaOptions = $api.queryOptions("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })

  const updateNote = $api.useMutation("put", "/notes/{id}", {
    onMutate: (variables) => {
      queryClient.cancelQueries({ queryKey: ["get", "/notes/{id}"] })

      const update = variables.body as Partial<Note>

      $api.setQueryData(noteOptions, (prevData) => ({
        ...prevData,
        ...update,
      }))

      return { previousNote: note.data }
    },
    onSettled: () => {
      $api.invalidateQueries(notesOptions)
    },
  })

  const generateSignedUploadUrl = $api.useMutation("post", "/notes/{id}/media/signed-upload")

  const finishUpload = $api.useMutation("post", "/uploads/finish/{id}")

  const deleteMedia = $api.useMutation("delete", "/notes/{id}/media/{media_id}", {
    onSuccess: () => {
      $api.invalidateQueries(noteMediaOptions)
    },
  })

  const debouncedSave = useDebounceFields((changes: Record<string, any>) => {
    updateNote.mutate({
      params: { path: { id: noteId } },
      body: changes,
    })
  }, 1000)

  const noteQueryOptions = $api.queryOptions("get", "/notes/{id}", {
    params: { path: { id: noteId } },
  })
  const notesQueryOptions = $api.queryOptions("get", "/notes")

  const updateField = <T extends keyof Note>(field: T, value: NonNullable<Note[T]>) => {
    console.log(`Updating field ${field} with value:`, value)
    $api.setQueryData(noteQueryOptions, (prevData) => ({
      ...prevData,
      [field]: value,
    }))
    debouncedSave({ [field]: value })
  }

  const updateContent = (text: string, json: any) => {
    const firstLine = text.split("\n")[0] || ""

    $api.setQueryData(noteQueryOptions, (prevData) => ({
      ...prevData,
      title: firstLine,
    }))
    $api.setQueryData(
      notesQueryOptions,
      updateItemInList({ title: firstLine }, "id", {
        keyValue: noteId,
      }),
    )

    debouncedSave({
      content: text,
      content_json: json,
    })
  }

  const handleMediaUpload = async (file: { uri: string; type: string; name: string; size: number }) => {
    try {
      // Step 1: Generate signed upload URL
      const signedUrlResponse = await generateSignedUploadUrl.mutateAsync({
        params: { path: { id: noteId } },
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
      $api.invalidateQueries(noteMediaOptions)
    } catch (error) {
      console.error("Failed to upload media:", error)
      throw error
    }
  }

  const handleMediaDelete = async (mediaId: string) => {
    try {
      await deleteMedia.mutateAsync({
        params: { path: { id: noteId, media_id: mediaId } },
      })
    } catch (error) {
      console.error("Failed to delete media:", error)
    }
  }

  const handleMediaPress = (media: NoteMediaResponse) => {
    // TODO: Implement media preview/download
    console.log("Media pressed:", media)
  }

  if (note.isLoading) {
    return (
      <View style={styles.container}>
        <KText>Loading...</KText>
      </View>
    )
  }

  const currentTitle = note.data?.title || ""
  const currentCompleted = note.data?.completed || false
  const currentEndDate = note.data?.end_date || ""

  return (
    <View style={{ flex: 1 }} key={noteId}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 70}
      >
        <ScrollView style={styles.container} contentContainerStyle={{ gap: 16 }}>
          {/* <View style={styles.titleContainer}>
            <KEditableText
              defaultValue={currentTitle}
              onChangeText={(text) => updateField("title", text)}
              placeholder="Note title"
              style={styles.titleWrapper}
              textStyle={styles.titleText}
            />
          </View> */}

          <KListSection title="Content">
            <View style={styles.descriptionContainer}>
              <RichText
                initialText={note.data?.content ?? ""}
                initialContent={note.data?.content_json ?? {}}
                onChange={(state) => {
                  updateContent(state.text, state.json)
                }}
              />
            </View>
          </KListSection>

          <KListSection title="Details">
            <KListItem>
              <KText>Priority</KText>
              <PriorityPicker variant="ghost" size="slot" priority={note.data?.priority as PriorityOption} />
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

          <KListSection title="Media">
            <View style={styles.mediaContainer}>
              <MediaUpload onUpload={handleMediaUpload} disabled={generateSignedUploadUrl.isPending} />
              {noteMedia.data && (
                <MediaGallery
                  media={noteMedia.data}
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
