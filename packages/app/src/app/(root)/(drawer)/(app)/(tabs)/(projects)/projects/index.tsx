import { useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"

import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs"
import { useHeaderHeight } from "@react-navigation/elements"
import { router } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KButton, KIcon, KInput, KListItem, KModal, KPopup, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { constants, useTheme } from "@/theme"
import { removeItemFromList } from "@/util/array"
import { select } from "@/util/display"

export default function ProjectsScreen() {
  const theme = useTheme()
  const { me } = useMe()
  const [isAddModalVisible, setIsAddModalVisible] = useState(false)
  const [newProjectTitle, setNewProjectTitle] = useState("")
  const [newProjectDescription, setNewProjectDescription] = useState("")
  const [newProjectColor, setNewProjectColor] = useState("#3B82F6")

  const headerHeight = useHeaderHeight()
  const bottomTabHeight = useBottomTabBarHeight()
  const tabBarHeight = select({
    desktop: 0,
    mobile: bottomTabHeight,
  })

  const projectsQuery = $api.useQuery("get", "/projects")
  const createProjectMutation = $api.useMutation("post", "/projects", {
    onSuccess: (data) => {
      $api.setQueryData($api.queryOptions("get", "/projects"), (oldData) => {
        return [...(oldData || []), data]
      })
      setIsAddModalVisible(false)
      setNewProjectTitle("")
      setNewProjectDescription("")
      setNewProjectColor("#3B82F6")
    },
  })

  const deleteProjectMutation = $api.useMutation("delete", "/projects/{id}", {
    onMutate: ({ params }) => {
      $api.setQueryData($api.queryOptions("get", "/projects"), removeItemFromList("id", params.path.id))
      $api.setQueryData($api.queryOptions("get", "/notes"), (oldData) => {
        if (!oldData) return []
        return oldData.map((note) => {
          if (note.project_id === params.path.id) {
            return { ...note, project_id: null }
          }
          return note
        })
      })
    },
  })

  const handleCreateProject = () => {
    if (!newProjectTitle.trim() || !me?.current_workspace) return

    createProjectMutation.mutate({
      body: {
        wid: me.current_workspace,
        title: newProjectTitle.trim(),
        description: newProjectDescription.trim(),
        color: newProjectColor,
      },
    })
  }

  const handleDeleteProject = (projectId: string) => {
    deleteProjectMutation.mutate({
      params: { path: { id: projectId } },
    })
  }

  const handleProjectPress = (project: components["schemas"]["ProjectResponse"]) => {
    router.push(`/(root)/(drawer)/(app)/(tabs)/(projects)/projects/${project.id}`)
  }

  const renderProject = ({ item: project }: { item: components["schemas"]["ProjectResponse"] }) => (
    <KListItem onPress={() => handleProjectPress(project)} showChevron>
      <View style={styles.projectItem}>
        <View style={[styles.colorIndicator, { backgroundColor: project.color }]} />
        <View style={styles.projectContent}>
          <KText style={styles.projectTitle}>{project.title}</KText>
          {project.description ? <KText style={styles.projectDescription}>{project.description}</KText> : null}
        </View>
        <KButton
          variant="ghost"
          onPress={(e) => {
            e.stopPropagation()
            handleDeleteProject(project.id)
          }}
          loading={deleteProjectMutation.isPending}
        >
          <KIcon />
        </KButton>
      </View>
    </KListItem>
  )

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        data={projectsQuery.data || []}
        renderItem={renderProject}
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
            <KText style={styles.emptyTitle}>No Projects Yet</KText>
            <KText style={styles.emptyDescription}>Create your first project to organize your notes</KText>
          </View>
        }
      />

      <View style={[styles.fab, { bottom: tabBarHeight + constants.spacing[4] }]}>
        <KButton variant="primary" onPress={() => setIsAddModalVisible(true)} style={styles.fabButton}>
          <KIcon name="plus" />
        </KButton>
      </View>

      <KPopup open={isAddModalVisible} onClose={() => setIsAddModalVisible(false)}>
        <View style={styles.modalContent}>
          <KText style={styles.modalTitle}>Create New Project</KText>

          <KInput
            placeholder="Project title"
            value={newProjectTitle}
            onChangeText={setNewProjectTitle}
            style={styles.modalInput}
          />

          <KInput
            placeholder="Description (optional)"
            value={newProjectDescription}
            onChangeText={setNewProjectDescription}
            style={styles.modalInput}
            multiline
          />

          <View style={styles.colorPicker}>
            <KText style={styles.colorLabel}>Color</KText>
            <View style={styles.colorOptions}>
              {["#3B82F6", "#EF4444", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899"].map((color) => (
                <KButton
                  key={color}
                  variant="ghost"
                  onPress={() => setNewProjectColor(color)}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    newProjectColor === color && styles.selectedColor,
                  ]}
                >
                  <KText>{color}</KText>
                </KButton>
              ))}
            </View>
          </View>

          <View style={styles.modalActions}>
            <KButton variant="outline" onPress={() => setIsAddModalVisible(false)}>
              <KText>Cancel</KText>
            </KButton>
            <KButton
              variant="primary"
              onPress={handleCreateProject}
              loading={createProjectMutation.isPending}
              disabled={!newProjectTitle.trim()}
            >
              <KText>Create</KText>
            </KButton>
          </View>
        </View>
      </KPopup>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: constants.spacing[4],
  },
  projectItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: constants.spacing[3],
    width: "100%",
  },
  colorIndicator: {
    width: constants.spacing[3],
    height: constants.spacing[3],
    borderRadius: constants.spacing[3] / 2,
  },
  projectContent: {
    flex: 1,
    gap: constants.spacing[1],
  },
  projectTitle: {
    fontSize: constants.fontSizes[4],
    fontWeight: "600",
  },
  projectDescription: {
    fontSize: constants.fontSizes[3],
    opacity: 0.7,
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
    width: constants.spacing[7],
    height: constants.spacing[6],
    borderRadius: constants.spacing[6],
  },
  modalContent: {
    gap: constants.spacing[4],
  },
  modalTitle: {
    fontSize: constants.fontSizes[5],
    fontWeight: "600",
    textAlign: "center",
  },
  modalInput: {
    marginBottom: constants.spacing[2],
  },
  colorPicker: {
    gap: constants.spacing[2],
  },
  colorLabel: {
    fontSize: constants.fontSizes[3],
    fontWeight: "500",
  },
  colorOptions: {
    flexDirection: "row",
    gap: constants.spacing[2],
  },
  colorOption: {
    width: constants.spacing[6],
    height: constants.spacing[6],
    borderRadius: constants.spacing[6] / 2,
  },
  selectedColor: {
    borderWidth: 2,
    borderColor: "#000",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: constants.spacing[3],
    marginTop: constants.spacing[2],
  },
})
