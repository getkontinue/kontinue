import { useState } from "react"
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { useRouter } from "expo-router"
import { CheckIcon, SettingsIcon } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import { KButton, KIcon, KInput, KModal, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { v4 } from "@/util/uuid"

export default function WorkspacesScreen() {
  const theme = useTheme()
  const router = useRouter()
  const safeAreaInsets = useSafeAreaInsets()
  const scrollInsets = usePlatformScrollInsets()

  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false)
  const [isEditModalVisible, setIsEditModalVisible] = useState(false)
  const [editingWorkspace, setEditingWorkspace] = useState<{ id: string; name: string } | null>(null)
  const [newWorkspaceName, setNewWorkspaceName] = useState("")

  const { me } = useMe()
  const workspacesQuery = $api.useQuery("get", "/workspaces")
  const userOptions = $api.queryOptions("get", "/users/me")
  const workspaceOptions = $api.queryOptions("get", "/workspaces")

  const createWorkspaceMutation = $api.useMutation("post", "/workspaces", {
    onMutate: (payload) => {
      const newWorkspace = {
        id: payload.body.id || v4(),
        name: payload.body.name,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      $api.setQueryData(workspaceOptions, (oldData) => {
        return mapItemIntoList(newWorkspace, "id", { behaviour: "append" })(oldData)
      })

      return newWorkspace
    },
    onSuccess: (data) => {
      $api.setQueryData(workspaceOptions, mapItemIntoList(data, "id"))
      setIsCreateModalVisible(false)
      setNewWorkspaceName("")
    },
    onError: (error) => {
      console.error("Error creating workspace:", error)
      Alert.alert("Error", "Failed to create workspace")
    },
  })

  const updateWorkspaceMutation = $api.useMutation("put", "/workspaces/{id}", {
    onMutate: ({ params, body }) => {
      const updatedWorkspace = {
        id: params.path.id,
        name: body.name || "",
        updated_at: new Date().toISOString(),
      }

      $api.setQueryData(workspaceOptions, mapItemIntoList(updatedWorkspace, "id"))

      setIsEditModalVisible(false)
      setEditingWorkspace(null)
      setNewWorkspaceName("")

      return updatedWorkspace
    },
    onError: (error) => {
      console.error("Error updating workspace:", error)
      Alert.alert("Error", "Failed to update workspace")
    },
  })

  const deleteWorkspaceMutation = $api.useMutation("delete", "/workspaces/{id}", {
    onMutate: ({ params }) => {
      $api.setQueryData(workspaceOptions, (oldData) => {
        return oldData?.filter((workspace) => workspace.id !== params.path.id)
      })
    },
    onError: (error) => {
      console.error("Error deleting workspace:", error)
      Alert.alert("Error", "Failed to delete workspace")
    },
  })

  const handleCreateWorkspace = () => {
    if (!newWorkspaceName.trim()) return
    createWorkspaceMutation.mutate({ body: { id: v4(), name: newWorkspaceName } })
  }

  const handleEditWorkspace = (workspace: { id: string; name: string }) => {
    setEditingWorkspace(workspace)
    setNewWorkspaceName(workspace.name)
    setIsEditModalVisible(true)
  }

  const handleUpdateWorkspace = () => {
    if (!editingWorkspace || !newWorkspaceName.trim()) return
    updateWorkspaceMutation.mutate({
      params: { path: { id: editingWorkspace.id } },
      body: { name: newWorkspaceName },
    })
  }

  const handleDeleteWorkspace = (workspaceId: string) => {
    Alert.alert("Delete Workspace", "Are you sure you want to delete this workspace?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteWorkspaceMutation.mutate({ params: { path: { id: workspaceId } } }),
      },
    ])
  }

  const handleSwitchWorkspace = (workspaceId: string) => {
    if (workspaceId === me?.current_workspace) return
    Alert.alert(
      "Switch Workspace",
      "Workspace switching functionality will be implemented with a dedicated endpoint.",
      [{ text: "OK" }],
    )
  }

  const handleWorkspaceSettings = (workspaceId: string) => {
    router.push(`/workspaces/${workspaceId}/settings`)
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          { paddingTop: scrollInsets.top + constants.spacing[4], paddingBottom: safeAreaInsets.bottom },
        ]}
      >
        <View style={styles.header}>
          <KText style={styles.title}>Manage Workspaces</KText>
          <KText style={[styles.subtitle, { color: theme.grayScale[10] }]}>
            Switch between workspaces or manage your workspace settings.
          </KText>
        </View>

        <View style={styles.section}>
          <KText style={[styles.sectionTitle, { color: theme.grayScale[11] }]}>Your Workspaces</KText>
          {workspacesQuery.data?.map((workspace) => (
            <Pressable
              key={workspace.id}
              onPress={() => handleSwitchWorkspace(workspace.id)}
              style={[
                styles.workspaceItem,
                workspace.id === me?.current_workspace && { backgroundColor: theme.grayScale[3] },
              ]}
            >
              <View style={styles.workspaceContent}>
                <View style={styles.workspaceInfo}>
                  <KText style={styles.workspaceName}>{workspace.name}</KText>
                  {workspace.id === me?.current_workspace && (
                    <View style={styles.currentBadge}>
                      <KIcon size="slot">
                        <CheckIcon />
                      </KIcon>
                      <KText style={[styles.currentText, { color: theme.grayScale[11] }]}>Current</KText>
                    </View>
                  )}
                </View>
                <KModal
                  trigger={
                    <KButton variant="ghost">
                      <KIcon size="slot">
                        <SettingsIcon />
                      </KIcon>
                    </KButton>
                  }
                >
                  <View style={styles.popupContent}>
                    <KButton variant="ghost" onPress={() => handleWorkspaceSettings(workspace.id)}>
                      <KText>Settings</KText>
                    </KButton>
                    <KButton variant="ghost" onPress={() => handleEditWorkspace(workspace)}>
                      <KText>Edit</KText>
                    </KButton>
                    <KButton variant="ghost" onPress={() => handleDeleteWorkspace(workspace.id)}>
                      <KText style={{ color: theme.grayScale[11] }}>Delete</KText>
                    </KButton>
                  </View>
                </KModal>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <KModal open={isCreateModalVisible} onClose={() => setIsCreateModalVisible(false)}>
        <View style={styles.modalContent}>
          <KText style={styles.modalTitle}>Create New Workspace</KText>
          <KInput
            placeholder="Enter workspace name"
            value={newWorkspaceName}
            onChangeText={setNewWorkspaceName}
            autoFocus
          />
          <View style={styles.modalButtons}>
            <KButton variant="outline" onPress={() => setIsCreateModalVisible(false)}>
              <KText>Cancel</KText>
            </KButton>
            <KButton
              onPress={handleCreateWorkspace}
              loading={createWorkspaceMutation.isPending}
              disabled={!newWorkspaceName.trim()}
            >
              <KText>Create</KText>
            </KButton>
          </View>
        </View>
      </KModal>

      <KModal open={isEditModalVisible} onClose={() => setIsEditModalVisible(false)}>
        <View style={styles.modalContent}>
          <KText style={styles.modalTitle}>Edit Workspace</KText>
          <KInput
            placeholder="Enter workspace name"
            value={newWorkspaceName}
            onChangeText={setNewWorkspaceName}
            autoFocus
          />
          <View style={styles.modalButtons}>
            <KButton variant="outline" onPress={() => setIsEditModalVisible(false)}>
              <KText>Cancel</KText>
            </KButton>
            <KButton
              onPress={handleUpdateWorkspace}
              loading={updateWorkspaceMutation.isPending}
              disabled={!newWorkspaceName.trim()}
            >
              <KText>Update</KText>
            </KButton>
          </View>
        </View>
      </KModal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: constants.spacing[4],
    gap: constants.spacing[6],
  },
  header: {
    gap: constants.spacing[2],
  },
  title: {
    fontSize: constants.fontSizes[5],
    fontWeight: constants.fontWeights.bold,
  },
  subtitle: {
    fontSize: constants.fontSizes[3],
    lineHeight: 20,
  },
  section: {
    gap: constants.spacing[3],
  },
  sectionTitle: {
    fontSize: constants.fontSizes[4],
    fontWeight: constants.fontWeights.semiBold,
  },
  workspaceItem: {
    paddingHorizontal: constants.spacing[4],
    paddingVertical: constants.spacing[3],
    borderRadius: constants.spacing[2],
  },
  workspaceContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  workspaceInfo: {
    flex: 1,
    gap: constants.spacing[1],
  },
  workspaceName: {
    fontSize: constants.fontSizes[4],
    fontWeight: constants.fontWeights.medium,
  },
  currentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: constants.spacing[1],
  },
  currentText: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.medium,
  },
  popupContent: {
    gap: constants.spacing[2],
  },
  modalContent: {
    gap: constants.spacing[4],
    padding: constants.spacing[4],
  },
  modalTitle: {
    fontSize: constants.fontSizes[4],
    fontWeight: constants.fontWeights.semiBold,
    textAlign: "center",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: constants.spacing[3],
  },
})
