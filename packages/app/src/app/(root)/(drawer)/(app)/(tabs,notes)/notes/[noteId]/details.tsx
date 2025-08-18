import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { useGlobalSearchParams } from "expo-router"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { type PriorityOption, PriorityPicker } from "@/components/PriorityPicker"
import { KCheckbox, KInput, KListItem, KListSection, KText } from "@/components/ui"
import { KDatePicker } from "@/components/ui/KDatePicker"
import { useDebounceFields } from "@/hooks/useDebounce"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants } from "@/theme"
import { updateItemInPaginatedList } from "@/util/array"

type Note = components["schemas"]["NoteResponse"]

export default function NoteScreenDetails() {
  const scrollInsets = usePlatformScrollInsets()

  const { noteId } = useGlobalSearchParams<{ noteId: string }>()
  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId } },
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
      $api.setInfiniteQueryData(notesOptions, updateItemInPaginatedList("notes", { id: noteId, ...update }, "id"))

      return { previousNote: note.data }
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

  const updateField = <T extends keyof Note>(field: T, value: NonNullable<Note[T]>) => {
    $api.setQueryData(noteQueryOptions, (prevData) => ({
      ...prevData,
      [field]: value,
    }))
    debouncedSave({ [field]: value })
  }

  if (note.isLoading) {
    return (
      <View style={styles.container}>
        <KText>Loading...</KText>
      </View>
    )
  }

  const currentCompleted = note.data?.completed || false
  const currentEndDate = note.data?.end_date || ""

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
            flex: 1,
            gap: constants.spacing[5],
            paddingTop: scrollInsets.top + TopTabsHeight,
          }}
        >
          <KListSection title="Details">
            <KListItem>
              <KText>Priority</KText>
              <PriorityPicker
                size="slot"
                priority={note.data?.priority as PriorityOption}
                onChange={(priority) => {
                  updateField("priority", priority)
                }}
              />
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
})
