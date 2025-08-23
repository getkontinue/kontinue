import { useEffect } from "react"
import { StyleSheet, View } from "react-native"

import { useLocalSearchParams } from "expo-router"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { RichText } from "@/components/RichText/RichText"
import { KText } from "@/components/ui"
import { useDebounceFields } from "@/hooks/useDebounce"
import { updateItemInPaginatedList } from "@/util/array"

type Note = components["schemas"]["NoteResponse"]

export default function NoteScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>()

  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId } },
    enabled: !!noteId,
  })
  const noteOptions = $api.queryOptions("get", "/notes/{id}", {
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
      $api.setInfiniteQueryData(
        notesOptions,
        updateItemInPaginatedList("notes", { id: noteId, ...update }, "id", {
          mergeExisting: true,
        }),
      )

      return { previousNote: note.data }
    },
    onSettled: () => {
      $api.invalidateQueries(notesOptions)
    },
  })

  const debouncedSave = useDebounceFields((changes: Record<string, any>) => {
    updateNote.mutate({
      params: { path: { id: noteId } },
      body: changes,
    })
  }, 1000)

  const updateContent = (text: string, json: any) => {
    const firstLine = text.split("\n")[0] || ""

    $api.setQueryData(noteOptions, (prevData) => ({
      ...prevData,
      title: firstLine,
      content: text,
      content_json: json,
    }))
    $api.setInfiniteQueryData(
      notesOptions,
      updateItemInPaginatedList("notes", { id: noteId, title: firstLine, content: text, content_json: json }, "id", {
        mergeExisting: true,
      }),
    )

    debouncedSave({
      content: text,
      content_json: json,
    })
  }

  if (note.isLoading) {
    return (
      <View style={styles.container}>
        <KText>Loading...</KText>
      </View>
    )
  }

  return (
    <RichText
      text={note.data?.content ?? ""}
      content={note.data?.content_json ?? {}}
      onChange={(state) => {
        updateContent(state.text, state.json)
      }}
    />
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
