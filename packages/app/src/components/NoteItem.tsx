import { StyleSheet, View } from "react-native"

import { useGlobalSearchParams } from "expo-router"
import Animated from "react-native-reanimated"
import Sortable from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KCheckbox, KText } from "@/components/ui"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList, updateItemInList } from "@/util/array"

type NoteItemProps = {
  note: components["schemas"]["NoteResponse"]
}

export const NoteItem = ({ note }: NoteItemProps) => {
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()

  const theme = useTheme()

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

  const description = note.content.split("\n").slice(1).join(" ").trim()

  return (
    <Animated.View
      style={[
        styles.note,
        {
          backgroundColor: noteId === note.id ? theme.grayScale[2] : theme.grayScale[0],
          transitionProperty: ["backgroundColor"],
          transitionDuration: 1000,
        },
      ]}
    >
      <Sortable.Touchable onTap={() => {}}>
        <KCheckbox
          checked={note.completed}
          onChange={(checked) =>
            updateNoteMutation.mutate({
              params: { path: { id: note.id } },
              body: { completed: checked },
            })
          }
        />
      </Sortable.Touchable>
      <View style={{ flex: 1, paddingRight: constants.spacing[2] }}>
        {note.title ? (
          <KText style={{ fontWeight: 500 }}>{note.title}</KText>
        ) : (
          <KText style={{ fontStyle: "italic", color: theme.grayScale[8] }}>Empty note</KText>
        )}
        <KText style={{ color: theme.grayScale[8] }} numberOfLines={2}>
          {description}
        </KText>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  note: {
    width: "100%",
    flexDirection: "row",
    gap: 8,
    minHeight: 60,
    paddingVertical: constants.spacing[2],
    paddingHorizontal: constants.spacing[2],
  },
})
