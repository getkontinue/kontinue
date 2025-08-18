import { StyleSheet, View } from "react-native"

import Animated from "react-native-reanimated"
import Sortable from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { KCheckbox, KIcon, KText } from "@/components/ui"
import { constants, useTheme } from "@/theme"
import { updateItemInPaginatedList } from "@/util/array"

import { PriorityIcon, priorityOptions } from "./PriorityPicker"

type NoteItemProps = {
  note: components["schemas"]["NoteResponse"]
  selected?: boolean
}

type NoteStatusProps = {
  note: components["schemas"]["NoteResponse"]
}

function NoteStatus({ note }: NoteStatusProps) {
  return (
    <View>
      {note.priority !== "default" ? (
        <PriorityIcon
          name={priorityOptions[note.priority].icon}
          color={priorityOptions[note.priority].color}
          size="slot-slot"
        />
      ) : null}
    </View>
  )
}

export function NoteItem({ note, selected }: NoteItemProps) {
  const theme = useTheme()

  const updateNoteMutation = $api.useMutation("put", `/notes/{id}`, {
    onMutate: (payload) => {
      $api.setInfiniteQueryData(
        notesOptions,
        updateItemInPaginatedList("notes", { id: payload.params.path.id, ...payload.body }, "id"),
      )
    },
  })

  const description = note.content.split("\n").slice(1).join(" ").trim()

  return (
    <Animated.View
      style={[
        styles.note,
        {
          backgroundColor: selected ? theme.grayScale[2] : "transparent",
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
        <NoteStatus note={note} />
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
