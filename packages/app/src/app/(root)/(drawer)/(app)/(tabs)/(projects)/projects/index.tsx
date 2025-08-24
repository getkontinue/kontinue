import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native"

import { router } from "expo-router"
import { TrashIcon } from "lucide-react-native"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { Swatch } from "@/components/Swatch"
import { KButton, KIcon, KModal, KText } from "@/components/ui"
import { useModal } from "@/components/ui/KModal"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { constants, useTheme } from "@/theme"
import { removeItemFromList } from "@/util/array"

export default function ProjectsScreen() {
  const modal = useModal()
  const theme = useTheme()

  const scrollInsets = usePlatformScrollInsets()

  const projectsQuery = $api.useQuery("get", "/projects")

  const deleteProjectMutation = $api.useMutation("delete", "/projects/{id}", {
    onMutate: ({ params }) => {
      $api.setQueryData($api.queryOptions("get", "/projects"), removeItemFromList("id", params.path.id))
      // $api.setQueryData($api.queryOptions("get", "/notes"), (oldData) => {
      //   if (!oldData) return []
      //   return oldData.map((note) => {
      //     if (note.project_id === params.path.id) {
      //       return { ...note, project_id: null }
      //     }
      //     return note
      //   })
      // })
    },
  })

  const handleDeleteProject = (projectId: string) => {
    deleteProjectMutation.mutate({
      params: { path: { id: projectId } },
    })
  }

  const handleProjectPress = (project: components["schemas"]["ProjectResponse"]) => {
    router.push(`/projects/${project.id}`)
  }

  const renderProject = ({ item: project }: { item: components["schemas"]["ProjectResponse"] }) => (
    <TouchableOpacity
      onPress={() => handleProjectPress(project)}
      style={{
        padding: constants.spacing[2],
      }}
    >
      <View style={styles.projectItem}>
        <Swatch size={constants.spacing[3]} color={project.color} />
        <View style={styles.projectContent}>
          <KText style={styles.projectTitle}>{project.title}</KText>
          {project.description ? <KText style={styles.projectDescription}>{project.description}</KText> : null}
        </View>
        <KModal
          trigger={
            <KButton variant="ghost">
              <KIcon size="slot">
                <TrashIcon />
              </KIcon>
            </KButton>
          }
          title="Really delete project?"
          description={`Are you sure you want to delete "${project.title}"? This action cannot be undone.`}
        >
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: constants.spacing[2] }}>
            <KButton variant="outline" onPress={modal.close}>
              <KText>Cancel</KText>
            </KButton>
            <KButton
              variant="soft"
              onPress={(e) => {
                e.stopPropagation()
                handleDeleteProject(project.id)
              }}
              loading={deleteProjectMutation.isPending}
            >
              <KText>Delete project</KText>
            </KButton>
          </View>
        </KModal>
      </View>
    </TouchableOpacity>
  )

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        data={projectsQuery.data || []}
        renderItem={renderProject}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingTop: scrollInsets.top,
          paddingBottom: scrollInsets.bottom,
          paddingHorizontal: constants.spacing[2],
        }}
        // @ts-ignore
        ItemSeparatorComponent={<View style={{ height: 1, backgroundColor: theme.grayScale[2] }} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <KText style={styles.emptyTitle}>No Projects Yet</KText>
            <KText style={styles.emptyDescription}>Create your first project to organize your notes</KText>
          </View>
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  projectItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: constants.spacing[3],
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
})
