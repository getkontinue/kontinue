import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native"

import { useLocalSearchParams } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { NoteLabelPicker } from "@/components/NoteLabelPicker"
import { NoteMembers } from "@/components/NoteMembers"
import { NoteRelationships } from "@/components/NoteRelationships"
import { type NoteTypeOption, NoteTypePicker } from "@/components/NoteTypePicker"
import { type PriorityOption, PriorityPicker } from "@/components/PriorityPicker"
import { Swatch } from "@/components/Swatch"
import { KCheckbox, KLabel, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { KDatePicker } from "@/components/ui/KDatePicker"
import { useModal } from "@/components/ui/KModal"
import { useDebounceFields } from "@/hooks/useDebounce"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { formatDateTime } from "@/localisation/dates"
import { constants, useTheme } from "@/theme"
import { updateItemInPaginatedList } from "@/util/array"

type Note = components["schemas"]["NoteResponse"]

type AssignProjectModalProps = {
  updateField: (field: keyof Note, value: NonNullable<Note[keyof Note]>) => void
}

function AssignProjectModal({ updateField }: AssignProjectModalProps) {
  const modal = useModal()
  const projects = $api.useQuery("get", "/projects")

  return (
    <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ paddingVertical: constants.spacing[2] }}>
      <KListSection>
        {projects.data?.map((proj) => (
          <KListItem
            key={proj.id}
            onPress={() => {
              updateField("project_id", proj.id)
              modal.close()
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[2] }}>
              <Swatch size={constants.spacing[2]} color={proj.color} />
              <KText>{proj.title}</KText>
            </View>
          </KListItem>
        ))}
      </KListSection>
    </ScrollView>
  )
}

export default function NoteScreenDetails() {
  const theme = useTheme()
  const scrollInsets = usePlatformScrollInsets()

  const { noteId } = useLocalSearchParams<{ noteId: string }>()
  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId } },
  })
  const noteOptions = $api.queryOptions("get", "/notes/{id}", {
    params: { path: { id: noteId } },
  })

  // Get current user to check permissions for label creation
  const currentUser = $api.useQuery("get", "/users/me")

  // Check if user is admin or owner (can create labels)
  const canCreateLabels = currentUser.data?.current_workspace
    ? true // For now, assume all users can create labels - this should be checked against user roles
    : false

  const project = $api.useQuery(
    "get",
    "/projects/{id}",
    {
      params: { path: { id: note.data?.project_id! } },
    },
    {
      enabled: !!note.data?.project_id,
    },
  )

  const updateNote = $api.useMutation("put", "/notes/{id}", {
    onMutate: (variables) => {
      const update = variables.body as Partial<Note>

      $api.setQueryData(noteOptions, (prevData) => {
        return {
          ...prevData,
          ...update,
        }
      })
    },
  })

  const debouncedSave = useDebounceFields((changes: Record<string, any>) => {
    updateNote.mutate({
      params: { path: { id: noteId } },
      body: changes,
    })
  }, 1000)

  const updateField = <T extends keyof Note>(field: T, value: NonNullable<Note[T]>) => {
    $api.setQueryData(noteOptions, (prevData) => {
      return {
        ...prevData,
        [field]: value,
      }
    })
    // @ts-ignore
    $api.setInfiniteQueryData(notesOptions, updateItemInPaginatedList("notes", { id: noteId, [field]: value }, "id"))
    debouncedSave({ [field]: value })
  }

  if (note.isLoading || !note.data) {
    return (
      <View style={styles.container}>
        <KText>Loading...</KText>
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 70}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={{
            gap: constants.spacing[5],
            paddingTop: scrollInsets.top + TopTabsHeight,
            paddingBottom: scrollInsets.bottom + constants.spacing[3],
          }}
        >
          <KListSection title="Details">
            <KListItem>
              <KText>Project</KText>
              <KModal
                title="Assign a project"
                description="The note will be organised within this project"
                trigger={
                  project.data ? (
                    <KLabel
                      icon
                      variant="ghost"
                      size="slot"
                      style={{ gap: constants.spacing[2], marginLeft: constants.spacing[0.5] }}
                    >
                      <Swatch size={constants.spacing[3]} color={project.data.color} />
                      <KText>{project.data.title}</KText>
                    </KLabel>
                  ) : (
                    <KLabel icon variant="ghost" size="slot">
                      <KText>No project</KText>
                    </KLabel>
                  )
                }
              >
                <AssignProjectModal updateField={updateField} />
              </KModal>
            </KListItem>

            <KListItem>
              <KText>Type</KText>
              <NoteTypePicker
                variant="ghost"
                size="slot"
                noteType={note.data?.note_type as NoteTypeOption}
                onChange={(noteType) => {
                  updateField("note_type", noteType)
                }}
                style={{ marginLeft: -15 }}
              />
            </KListItem>

            <KListItem>
              <KText>Priority</KText>
              <PriorityPicker
                variant="ghost"
                size="slot"
                priority={note.data?.priority as PriorityOption}
                onChange={(priority) => {
                  updateField("priority", priority)
                }}
                style={{ marginLeft: -12 }}
              />
            </KListItem>

            <KListItem>
              <KText>Status</KText>
              <Pressable onPress={() => updateField("completed", !note.data?.completed)}>
                <View style={styles.checkboxContainer}>
                  <KCheckbox
                    size={constants.spacing[4]}
                    checked={note.data?.completed || false}
                    onChange={(checked) => updateField("completed", checked)}
                  />
                  <KText>{note.data?.completed ? "Completed" : "Not Completed"}</KText>
                </View>
              </Pressable>
            </KListItem>
          </KListSection>

          <KListSection title="Dates">
            <KListItem>
              <KText>Start</KText>
              <KDatePicker
                trigger={
                  note?.data?.start_date ? (
                    <KText>{formatDateTime(note.data.start_date)}</KText>
                  ) : (
                    <KText style={{ color: theme.accentScale[8] }}>Select</KText>
                  )
                }
                onChange={(date) => updateField("start_date", date.toISOString())}
              />
            </KListItem>

            <KListItem>
              <KText>End</KText>
              <KDatePicker
                trigger={
                  note?.data?.end_date ? (
                    <KText>{formatDateTime(note.data.end_date)}</KText>
                  ) : (
                    <KText style={{ color: theme.accentScale[8] }}>Select</KText>
                  )
                }
                onChange={(date) => updateField("end_date", date.toISOString())}
              />
            </KListItem>
          </KListSection>

          <NoteRelationships
            noteId={noteId}
            relationships={note.data?.relationships}
            onRelationshipChange={() => note.refetch()}
          />

          <NoteLabelPicker
            noteId={noteId}
            assignedLabels={note.data?.labels}
            onLabelsChange={() => note.refetch()}
            canCreateLabels={canCreateLabels}
          />

          <NoteMembers noteId={noteId} members={note.data?.members} onMembersChange={() => note.refetch()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: constants.spacing[4],
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: constants.spacing[1],
  },
})
