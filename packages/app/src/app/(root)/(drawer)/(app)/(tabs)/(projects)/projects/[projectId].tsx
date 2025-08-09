import { useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"

import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs"
import { useHeaderHeight } from "@react-navigation/elements"
import { router, useLocalSearchParams } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { NoteItem } from "@/components/NoteItem"
import { KButton, KIcon, KInput, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { select } from "@/util/display"
import { v4 } from "@/util/uuid"

export default function ProjectDetailScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>()
  const theme = useTheme()
  const { me } = useMe()
  const [searchQuery, setSearchQuery] = useState("")

  const headerHeight = useHeaderHeight()
  const bottomTabHeight = useBottomTabBarHeight()
  const tabBarHeight = select({
    desktop: 0,
    mobile: bottomTabHeight,
  })

  const projectQuery = $api.useQuery("get", "/projects/{id}", {
    path: { id: projectId! },
  })

  const notesQuery = $api.useQuery("get", "/notes")
  const notesOptions = $api.queryOptions("get", "/notes")

  const createNoteMutation = $api.useMutation("post", "/notes", {
    onMutate: (payload) => {
      const newNote: components["schemas"]["NoteResponse"] = {
        id: payload.body.id || v4(),
        wid: me.me?.current_workspace!,
        title: payload.body.title,
        content: "",
        content_json: {},
        note_type: "note",
        completed: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        priority: "default",
        note_order: 0,
        project_id: payload.body.project_id || null,
        end_date: null,
        start_date: null,
      }

      $api.setQueryData(notesOptions, (oldData) => {
        return mapItemIntoList(newNote, "id")(oldData)
      })
    },
    onSuccess: (data) => {
      $api.setQueryData(notesOptions, mapItemIntoList(data, "id"))
    },
    scope: {
      id: "notes",
    },
  })

  const handleCreateNote = () => {
    const newId = v4()
    createNoteMutation.mutate(
      {
        body: {
          id: newId,
          title: "",
          project_id: projectId,
        },
      },
      {
        onSettled: () => {
          router.push(`/notes/${newId}`)
        },
      },
    )
  }

  // Filter notes by project
  const projectNotes = notesQuery.data?.filter((note) => note.project_id === projectId) || []

  // Further filter by search query if provided
  const filteredNotes = searchQuery
    ? projectNotes.filter((note) =>
        note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        note.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : projectNotes

  const handleNotePress = (note: components["schemas"]["NoteResponse"]) => {
    router.push(`/notes/${note.id}`)
  }

  const renderNote = ({ item: note }: { item: components["schemas"]["NoteResponse"] }) => (
    <NoteItem note={note} onPress={() => handleNotePress(note)} />
  )

  if (!projectId) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <KText>Project not found</KText>
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {projectQuery.data && (
        <View style={styles.header}>
          <View style={styles.projectHeader}>
            <View style={[styles.colorIndicator, { backgroundColor: projectQuery.data.color }]} />
            <View style={styles.projectInfo}>
              <KText style={styles.projectTitle}>{projectQuery.data.title}</KText>
              {projectQuery.data.description ? (
                <KText style={styles.projectDescription}>{projectQuery.data.description}</KText>
              ) : null}
            </View>
          </View>
        </View>
      )}

      <View style={styles.searchContainer}>
        <KInput
          placeholder="Search notes in this project..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchInput}
        />
      </View>

      <FlatList
        data={filteredNotes}
        renderItem={renderNote}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + constants.spacing[4],
            paddingBottom: tabBarHeight + constants.spacing[4],
          },
        ]}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <KText style={styles.emptyTitle}>No Notes Yet</KText>
            <KText style={styles.emptyDescription}>
              {searchQuery
                ? `No notes found matching "${searchQuery}"`
                : "Start adding notes to this project"}
            </KText>
          </View>
        }
      />

      <View style={[styles.fab, { bottom: tabBarHeight + constants.spacing[4] }]}>
        <KButton
          variant="default"
          onPress={handleCreateNote}
          loading={createNoteMutation.isPending}
          style={styles.fabButton}
        >
          <KIcon name="plus" />
        </KButton>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: constants.spacing[4],
    paddingBottom: constants.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: "#e1e1e1",
  },
  projectHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: constants.spacing[3],
  },
  colorIndicator: {
    width: constants.spacing[4],
    height: constants.spacing[4],
    borderRadius: constants.spacing[4] / 2,
  },
  projectInfo: {
    flex: 1,
    gap: constants.spacing[1],
  },
  projectTitle: {
    fontSize: constants.fontSizes[5],
    fontWeight: "700",
  },
  projectDescription: {
    fontSize: constants.fontSizes[3],
    opacity: 0.7,
  },
  searchContainer: {
    paddingHorizontal: constants.spacing[4],
    paddingVertical: constants.spacing[2],
  },
  searchInput: {
    marginBottom: 0,
  },
  listContent: {
    paddingHorizontal: constants.spacing[4],
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: constants.spacing[8],
    gap: constants.spacing[2],
  },
  emptyTitle: {
    fontSize: constants.fontSizes[5],
    fontWeight: "600",
  },
  emptyDescription: {
    fontSize: constants.fontSizes[3],
    textAlign: "center",
    opacity: 0.7,
  },
  fab: {
    position: "absolute",
    right: constants.spacing[4],
  },
  fabButton: {
    width: constants.spacing[10],
    height: constants.spacing[10],
    borderRadius: constants.spacing[10] / 2,
  },
})