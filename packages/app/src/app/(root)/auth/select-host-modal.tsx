import { StyleSheet, View } from "react-native"

import { router } from "expo-router"
import { useTranslation } from "react-i18next"

import { updateBaseUrl } from "@/api"
import { KButton, KIcon, KInput, KModal, KText } from "@/components/ui"
import { useHostOption, useHostUrl } from "@/storage/host"
import { constants } from "@/theme"

export default function Modal() {
  const { t } = useTranslation()
  const [hostOption, hostOptionMutation] = useHostOption()
  const [hostUrl, hostUrlMutation] = useHostUrl()

  return (
    <KModal loading={hostOption.isLoading || hostUrl.isLoading}>
      <View style={{ gap: constants.spacing[3] }}>
        <KButton
          onPress={() => {
            hostOptionMutation.mutate("cloud")
          }}
          variant={hostOption.data === "cloud" ? "outline" : "ghost"}
          align="left"
          style={styles.selectButton}
        >
          <KIcon name="cloud" size="slot" />
          <KText>{t("host.cloud")}</KText>
        </KButton>
        <KButton
          onPress={() => {
            hostOptionMutation.mutate("hosted-instance")
          }}
          variant={hostOption.data === "hosted-instance" ? "outline" : "ghost"}
          align="left"
          style={styles.selectButton}
        >
          <KIcon name="server" size="slot" />
          <KText>Hosted instance</KText>
        </KButton>
        {hostOption.data === "hosted-instance" && (
          <KInput
            placeholder="https://your.kontinue.host"
            value={hostUrl.data ?? ""}
            onChangeText={(text) => hostUrlMutation.mutate(text)}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
      </View>
      <KButton
        onPress={() => {
          if (hostOption.data === "hosted-instance") {
            updateBaseUrl(process.env.EXPO_PUBLIC_API_URL!)
          } else {
            updateBaseUrl("http://localhost:3000")
          }
          router.dismiss()
        }}
        style={styles.selectButton}
      >
        <KText>Done</KText>
      </KButton>
    </KModal>
  )
}

const styles = StyleSheet.create({
  selectButton: {
    flex: 1,
  },
})
