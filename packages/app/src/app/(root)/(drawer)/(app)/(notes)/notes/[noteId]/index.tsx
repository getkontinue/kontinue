import {
  Button,
  InputAccessoryView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { useLocalSearchParams } from "expo-router"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { RichText } from "@/components/RichText/RichText"
import { KText } from "@/components/ui"
import { useDebounceFields } from "@/hooks/useDebounce"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants } from "@/theme"
import { updateItemInList } from "@/util/array"
import { select } from "@/util/display"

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

  const notesOptions = $api.queryOptions("get", "/notes")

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
    <View style={styles.container}>
      <RichText
        text={note.data?.content ?? ""}
        content={note.data?.content_json ?? {}}
        onChange={(state) => {
          updateContent(state.text, state.json)
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
