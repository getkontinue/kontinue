import { StyleSheet, View } from "react-native"

import { Link } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KCheckbox, KText } from "@/components/ui"
import { constants } from "@/theme"
import { mapItemIntoList, updateItemInList } from "@/util/array"

type NoteItemProps = {
  note: components["schemas"]["NoteResponse"]
}

export const NoteItem = ({ note }: NoteItemProps) => {
  const updateNoteMutation = $api.useMutation("put", `/notes/{id}`, {
    onMutate: (payload) => {
      const noteOptions = $api.queryOptions("get", "/notes")
      $api.setQueryData(noteOptions, updateItemInList(payload.body, "id", { keyValue: payload.params.path.id }))
    },
    onSuccess: (data) => {
      const noteOptions = $api.queryOptions("get", "/notes")
      $api.setQueryData(noteOptions, mapItemIntoList(data, "id"))
    },
  })

  return (
    <Link href={`/notes/${note.id}`}>
      <View style={styles.note}>
        <KCheckbox
          checked={note.completed}
          onChange={(checked) =>
            updateNoteMutation.mutate({
              params: { path: { id: note.id } },
              body: { completed: checked },
            })
          }
        />
        <KText>{note.title}</KText>
      </View>
    </Link>
  )
}

const styles = StyleSheet.create({
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: constants.spacing[2],
  },
})
