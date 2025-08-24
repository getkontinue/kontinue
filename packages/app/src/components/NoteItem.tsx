import { StyleSheet, View, type ViewStyle } from "react-native"

import Animated from "react-native-reanimated"
import Sortable from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { Avatar } from "@/components/Avatar"
import { KCheckbox, KIcon, KText } from "@/components/ui"
import { formatDateShort, formatDateTimeShort } from "@/localisation/dates"
import { constants, useTheme } from "@/theme"
import { updateItemInPaginatedList } from "@/util/array"

import { PriorityIcon, priorityOptions } from "./PriorityPicker"

type NoteItemProps = {
  note: components["schemas"]["NoteResponse"]
  selected?: boolean
  disabled?: boolean
  style?: ViewStyle
}

type NoteStatusProps = {
  note: components["schemas"]["NoteResponse"]
}

function NoteStatus({ note }: NoteStatusProps) {
  const theme = useTheme()

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[0.5] }}>
      {note.priority !== "default" ? (
        <PriorityIcon
          name={priorityOptions[note.priority].icon}
          color={priorityOptions[note.priority].color}
          size="slot-slot"
        />
      ) : null}
      <KText style={{ fontSize: constants.fontSizes[1], color: theme.grayScale[8] }}>
        {note.start_date ? formatDateTimeShort(note.start_date) : null}
        {note.start_date && note.end_date ? " - " : null}
        {note.end_date ? formatDateTimeShort(note.end_date) : null}
      </KText>
    </View>
  )
}

type NoteMembersDisplayProps = {
  noteId: string
  members?: components["schemas"]["AssignedUserResponse"][]
}

type NoteLabelsDisplayProps = {
  noteId: string
  labels?: components["schemas"]["LabelResponse"][]
}

function NoteMembersDisplay({ noteId, members = [] }: NoteMembersDisplayProps) {
  if (members.length === 0) {
    return null
  }

  // Show maximum of 3 avatars, with "+N" for overflow
  const maxDisplay = 3
  const displayUsers = members.slice(0, maxDisplay)
  const overflow = members.length - maxDisplay

  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {displayUsers.map((user, index) => (
        <Avatar
          key={user.id}
          name={user.name}
          avatar={user.avatar}
          size="slot-slot"
          style={{
            marginLeft: index > 0 ? -8 : 0, // Overlap avatars slightly
            borderWidth: 1,
            borderColor: "#FFFFFF",
          }}
        />
      ))}
      {overflow > 0 && (
        <View
          style={{
            width: constants.spacing[6],
            height: constants.spacing[6],
            borderRadius: constants.spacing[3],
            backgroundColor: "#E5E7EB",
            justifyContent: "center",
            alignItems: "center",
            marginLeft: -8,
            borderWidth: 1,
            borderColor: "#FFFFFF",
          }}
        >
          <KText style={{ fontSize: 10, fontWeight: "600", color: "#6B7280" }}>+{overflow}</KText>
        </View>
      )}
    </View>
  )
}

function NoteLabelsDisplay({ noteId, labels = [] }: NoteLabelsDisplayProps) {
  if (labels.length === 0) {
    return null
  }

  // Show maximum of 3 labels, with "+N" for overflow
  const maxDisplay = 3
  const displayLabels = labels.slice(0, maxDisplay)
  const overflow = labels.length - maxDisplay

  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
      {displayLabels.map((label, index) => (
        <View
          key={label.id}
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: label.color || "#E5E7EB",
            paddingHorizontal: constants.spacing[2],
            paddingVertical: constants.spacing[1],
            borderRadius: constants.spacing[1],
            marginRight: index < displayLabels.length - 1 || overflow > 0 ? constants.spacing[1] : 0,
            minWidth: 0, // Allows text to be truncated
          }}
        >
          <KText
            style={{
              fontSize: 11,
              fontWeight: "500",
              color: "#374151", // Dark gray text for readability on colored background
            }}
            numberOfLines={1}
          >
            {label.name}
          </KText>
        </View>
      ))}
      {overflow > 0 && (
        <View
          style={{
            backgroundColor: "#E5E7EB",
            paddingHorizontal: constants.spacing[2],
            paddingVertical: constants.spacing[1],
            borderRadius: constants.spacing[1],
          }}
        >
          <KText style={{ fontSize: 11, fontWeight: "500", color: "#6B7280" }}>+{overflow}</KText>
        </View>
      )}
    </View>
  )
}

export function BasicNoteItem({ note, disabled, selected, style }: NoteItemProps) {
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
    <View
      style={[
        styles.baseNote,
        {
          backgroundColor: selected ? theme.grayScale[2] : "transparent",
        },
        style,
      ]}
    >
      {(note.note_type === "task" || note.completed) && (
        <KCheckbox
          disabled={disabled}
          checked={note.completed}
          onChange={(checked) =>
            updateNoteMutation.mutate({
              params: { path: { id: note.id } },
              body: { completed: checked },
            })
          }
        />
      )}
      <View
        style={{
          flex: 1,
          paddingRight: constants.spacing[2],
          paddingLeft: note.note_type !== "task" && !note.completed ? constants.spacing[2] : 0,
        }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <NoteStatus note={note} />
          <NoteMembersDisplay noteId={note.id} members={note.members} />
        </View>
        {note.title ? (
          <KText style={{ fontWeight: 500 }}>{note.title}</KText>
        ) : (
          <KText style={{ fontStyle: "italic", color: theme.grayScale[8] }}>Empty note</KText>
        )}
        <KText style={{ color: theme.grayScale[8] }} numberOfLines={2}>
          {description}
        </KText>
        <NoteLabelsDisplay noteId={note.id} labels={note.labels} />
      </View>
    </View>
  )
}

export function NoteItem({ note, disabled, selected, style }: NoteItemProps) {
  return <BasicNoteItem note={note} disabled={disabled} selected={selected} style={[styles.note, style]} />
}

const styles = StyleSheet.create({
  baseNote: {
    flexDirection: "row",
    gap: 8,
  },
  note: {
    width: "100%",
    minHeight: 60,
    paddingVertical: constants.spacing[2],
    paddingHorizontal: constants.spacing[2],
  },
})
