import { StyleSheet, View } from "react-native"

import type { DrawerContentComponentProps } from "@react-navigation/drawer"
import { DrawerContentScrollView } from "@react-navigation/drawer"
import { DrawerActions } from "@react-navigation/native"
import { router, useGlobalSearchParams, useNavigation, usePathname } from "expo-router"
import {
  BellIcon,
  CogIcon,
  HomeIcon,
  LogOutIcon,
  PlusCircleIcon,
  SearchIcon,
  ServerIcon,
  SquareKanbanIcon,
} from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { KButton, KIcon, KModal, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { constants, useTheme } from "@/theme"
import { mapItemIntoPaginatedList } from "@/util/array"
import { getLayout } from "@/util/display"
import { v4 } from "@/util/uuid"

import { AvatarUpload } from "./AvatarUpload"
import { DrawerItem } from "./DrawerItem"

export function DrawerContent(props: DrawerContentComponentProps) {
  const { projectId } = useGlobalSearchParams<{ projectId?: string }>()

  const { t } = useTranslation()
  const theme = useTheme()
  const layout = getLayout()
  const safeAreaInsets = useSafeAreaInsets()
  const { me } = useMe()

  const path = usePathname()

  const signOutMutation = $api.useMutation("post", "/users/signout", {
    onMutate: () => {
      queryClient.removeQueries({
        queryKey: ["get", "/users/me"],
      })
      queryClient.refetchQueries({
        queryKey: ["get", "/users/me"],
      })
      router.replace("/auth")
    },
    onSuccess: () => {},
  })

  const handleSignOut = () => {
    signOutMutation.mutate({})
  }

  const createNoteMutation = $api.useMutation("post", "/notes", {
    onMutate: (payload) => {
      const newNote: components["schemas"]["NoteResponse"] = {
        id: payload.body.id || v4(),
        wid: me?.current_workspace!,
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
        labels: [],
        members: [],
        relationships: [],
      }

      $api.setInfiniteQueryData(notesOptions, mapItemIntoPaginatedList("notes", newNote, "id"))
    },
  })

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <DrawerContentScrollView {...props} style={{ flex: 1 }}>
        {/* User Profile Section */}
        <View style={styles.userSection}>
          <View style={{ alignItems: "center" }}>
            <AvatarUpload
              currentAvatarUrl={me?.avatar}
              size={60}
              onAvatarUpdated={() => {
                // Invalidate user queries to refresh avatar
                $api.invalidateQueries({ queryKey: ["get", "/users/me"] })
              }}
            />
          </View>
          <KText style={[styles.userName, { color: theme.grayScale[11] }]}>{me?.name || "User"}</KText>
          <KText style={[styles.userEmail, { color: theme.grayScale[9] }]}>{me?.email}</KText>
        </View>
        <View style={[styles.divider, { backgroundColor: theme.grayScale[4] }]} />

        <KButton
          onPress={() => {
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
          }}
          style={{ marginBottom: constants.spacing[2] }}
        >
          <KIcon size="slot">
            <PlusCircleIcon />
          </KIcon>
          <KText>Create note</KText>
        </KButton>
        <DrawerItem
          label="Home"
          focused={path === "/" || path.startsWith("/notes")}
          onPress={() => {
            router.push("/(root)/(drawer)/(app)/(tabs)/(home)")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => (
            <KIcon size="slot">
              <HomeIcon />
            </KIcon>
          )}
        />
        <DrawerItem
          label="Projects"
          focused={path.startsWith("/projects")}
          onPress={() => {
            router.push("/(root)/(drawer)/(app)/(tabs)/(projects)/projects")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => (
            <KIcon size="slot">
              <SquareKanbanIcon />
            </KIcon>
          )}
        />
        <DrawerItem
          label="Notifications"
          focused={path.startsWith("/notifications")}
          onPress={() => {
            router.push("/notifications")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => (
            <KIcon size="slot">
              <BellIcon />
            </KIcon>
          )}
        />
        <View style={{ height: 1, backgroundColor: "#eee", marginVertical: constants.spacing[2] }} />
        <DrawerItem
          label="Search"
          focused={path.startsWith("/search")}
          onPress={() => {
            router.push("/search")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => (
            <KIcon size="slot">
              <SearchIcon />
            </KIcon>
          )}
        />

        <DrawerItem
          label="Workspaces"
          focused={path.startsWith("/workspaces")}
          onPress={() => {
            router.push("/workspaces")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => (
            <KIcon size="slot">
              <ServerIcon />
            </KIcon>
          )}
        />
      </DrawerContentScrollView>

      <View style={[styles.footer, { paddingBottom: safeAreaInsets.bottom }]}>
        <DrawerItem
          label="Preferences"
          focused={path.startsWith("/preferences")}
          onPress={() => {
            router.push("/preferences")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => (
            <KIcon size="slot">
              <CogIcon />
            </KIcon>
          )}
        />
        <KModal
          trigger={
            <DrawerItem
              label={t("auth.sign-out")}
              onPress={() => {}}
              icon={({ focused, color, size }) => (
                <KIcon size="slot">
                  <LogOutIcon />
                </KIcon>
              )}
            />
          }
        >
          <View style={styles.confirmationContainer}>
            <KText style={[styles.confirmationTitle, { color: theme.grayScale[11] }]}>
              {t("auth.sign-out-confirmation-title")}
            </KText>
            <KText style={[styles.confirmationMessage, { color: theme.grayScale[10] }]}>
              {t("auth.sign-out-confirmation-message")}
            </KText>
            <View style={styles.buttonContainer}>
              <KButton variant="outline">
                <KText>{t("generic.cancel")}</KText>
              </KButton>
              <KButton variant="soft" onPress={handleSignOut} loading={signOutMutation.isPending}>
                <KText>{t("auth.sign-out")}</KText>
              </KButton>
            </View>
          </View>
        </KModal>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  userSection: {
    paddingHorizontal: constants.spacing[4],
    paddingVertical: constants.spacing[4],
    alignItems: "center",
    gap: constants.spacing[2],
  },
  userName: {
    fontSize: constants.fontSizes[4],
    fontWeight: "600",
    textAlign: "center",
  },
  userEmail: {
    fontSize: constants.fontSizes[2],
    textAlign: "center",
  },
  divider: {
    height: 1,
    marginHorizontal: constants.spacing[4],
    marginVertical: constants.spacing[2],
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#e1e1e1",
    paddingHorizontal: constants.spacing[4],
    paddingVertical: constants.spacing[2],
  },
  confirmationContainer: {
    gap: constants.spacing[4],
  },
  confirmationTitle: {
    fontSize: constants.fontSizes[4],
    fontWeight: "600",
    textAlign: "center",
  },
  confirmationMessage: {
    fontSize: constants.fontSizes[3],
    textAlign: "center",
    lineHeight: 20,
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: constants.spacing[3],
  },
})
