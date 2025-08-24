import { useEffect, useState } from "react"
import { Alert, ScrollView, StyleSheet, View } from "react-native"

import { useGlobalSearchParams, useRouter } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import { KButton, KCheckbox, KText } from "@/components/ui"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { constants, useTheme } from "@/theme"

export default function WorkspaceSettingsScreen() {
  const theme = useTheme()
  const router = useRouter()
  const safeAreaInsets = useSafeAreaInsets()
  const scrollInsets = usePlatformScrollInsets()
  const { workspaceId } = useGlobalSearchParams<{ workspaceId: string }>()

  const [settings, setSettings] = useState({
    notes: {
      orderToTopOnEdit: false,
    },
  })

  const workspacesQuery = $api.useQuery("get", "/workspaces")
  const currentWorkspace = workspacesQuery.data?.find((ws) => ws.id === workspaceId)

  const updateWorkspaceMutation = $api.useMutation("put", "/workspaces/{id}", {
    onSuccess: () => {
      Alert.alert("Success", "Workspace settings updated successfully")
    },
    onError: (error) => {
      console.error("Error updating workspace settings:", error)
      Alert.alert("Error", "Failed to update workspace settings")
    },
  })

  // Load current workspace settings
  useEffect(() => {
    if (currentWorkspace?.settings) {
      setSettings((prevSettings) => ({
        ...prevSettings,
        ...currentWorkspace.settings,
      }))
    }
  }, [currentWorkspace?.settings])

  const handleSaveSettings = () => {
    if (!workspaceId) return

    updateWorkspaceMutation.mutate({
      params: { path: { id: workspaceId } },
      body: { settings },
    })
  }

  const handleOrderToTopOnEditChange = (value: boolean) => {
    setSettings((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        orderToTopOnEdit: value,
      },
    }))
  }

  if (!currentWorkspace) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <KText style={styles.errorText}>Workspace not found</KText>
      </View>
    )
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
          <KText style={styles.title}>{currentWorkspace.name} Settings</KText>
          <KText style={[styles.subtitle, { color: theme.grayScale[10] }]}>
            Configure workspace-specific settings and preferences.
          </KText>
        </View>

        <View style={styles.section}>
          <KText style={[styles.sectionTitle, { color: theme.grayScale[11] }]}>Notes</KText>

          <View style={styles.settingItem}>
            <View style={styles.settingContent}>
              <KText style={styles.settingLabel}>Order to Top on Edit</KText>
              <KText style={[styles.settingDescription, { color: theme.grayScale[10] }]}>
                Automatically move notes to the top when they are edited
              </KText>
            </View>
            <KCheckbox checked={settings.notes.orderToTopOnEdit} onCheckedChange={handleOrderToTopOnEditChange} />
          </View>
        </View>

        <View style={styles.actions}>
          <KButton variant="outline" onPress={() => router.back()}>
            <KText>Cancel</KText>
          </KButton>
          <KButton onPress={handleSaveSettings} loading={updateWorkspaceMutation.isPending}>
            <KText>Save Settings</KText>
          </KButton>
        </View>
      </ScrollView>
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
    gap: constants.spacing[4],
  },
  sectionTitle: {
    fontSize: constants.fontSizes[4],
    fontWeight: constants.fontWeights.semiBold,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: constants.spacing[4],
    paddingVertical: constants.spacing[3],
    gap: constants.spacing[4],
  },
  settingContent: {
    flex: 1,
    gap: constants.spacing[1],
  },
  settingLabel: {
    fontSize: constants.fontSizes[4],
    fontWeight: constants.fontWeights.medium,
  },
  settingDescription: {
    fontSize: constants.fontSizes[3],
    lineHeight: 18,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: constants.spacing[3],
  },
  errorText: {
    textAlign: "center",
    fontSize: constants.fontSizes[4],
    padding: constants.spacing[4],
  },
})
