import { ScrollView, StyleSheet, View } from "react-native"

import type { DrawerContentComponentProps } from "@react-navigation/drawer"
import { DrawerContentScrollView, DrawerItem } from "@react-navigation/drawer"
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
          onPress={() => props.navigation.navigate("(app)")}
          icon={({ focused, color, size }) => <KIcon name="home" />}
        />
      </DrawerContentScrollView>

      <View style={[styles.footer, { paddingBottom: safeAreaInsets.bottom + constants.spacing[4] }]}>
        <KPopup
          trigger={
            <View style={styles.item}>
              <KIcon size="slot">
                <LogOutIcon />
              </KIcon>
              <KText style={[styles.signoutText, { color: theme.grayScale[10] }]}>{t("auth.sign-out")}</KText>
            </View>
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
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: constants.spacing[2],
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#e1e1e1",
    paddingHorizontal: constants.spacing[4],
    paddingTop: constants.spacing[4],
  },
  signoutText: {
    fontSize: constants.fontSizes[3],
    fontWeight: "500",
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
