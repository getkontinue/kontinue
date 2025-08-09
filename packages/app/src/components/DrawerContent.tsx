import { ScrollView, StyleSheet, View } from "react-native"

import type { DrawerContentComponentProps } from "@react-navigation/drawer"
import { DrawerContentScrollView, DrawerItem } from "@react-navigation/drawer"
import { DrawerActions } from "@react-navigation/native"
import { router } from "expo-router"
import { LogOutIcon } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api, queryClient } from "@/api"
import { KButton, KIcon, KListItem, KPopup, KText } from "@/components/ui"
import { constants, useTheme } from "@/theme"

export function DrawerContent(props: DrawerContentComponentProps) {
  const { t } = useTranslation()
  const theme = useTheme()
  const safeAreaInsets = useSafeAreaInsets()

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

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <DrawerContentScrollView {...props} style={{ flex: 1 }}>
        <DrawerItem
          label="Home"
          onPress={() => {
            router.push("/(root)/(drawer)/(app)/(tabs)/(home)")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => <KIcon name="home" size="slot" />}
        />
        <DrawerItem
          label="Projects"
          onPress={() => {
            router.push("/(root)/(drawer)/(app)/(tabs)/(projects)/projects")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => <KIcon name="box" size="slot" />}
        />
        <DrawerItem
          label="Search"
          onPress={() => {
            router.push("/search")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => <KIcon name="search" size="slot" />}
        />
        <DrawerItem
          label="Workspaces"
          onPress={() => {
            router.push("/workspaces")
            props.navigation.dispatch(DrawerActions.closeDrawer())
          }}
          icon={({ focused, color, size }) => <KIcon name="server" size="slot" />}
        />
      </DrawerContentScrollView>

      <View style={[styles.footer, { paddingBottom: safeAreaInsets.bottom }]}>
        <KPopup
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
        </KPopup>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#e1e1e1",
    paddingHorizontal: constants.spacing[4],
    paddingTop: constants.spacing[1],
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
