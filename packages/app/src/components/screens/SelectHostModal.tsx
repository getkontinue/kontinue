import { StyleSheet, View } from "react-native"

import { router } from "expo-router"
import { CloudIcon, ServerIcon } from "lucide-react-native"
import { useTranslation } from "react-i18next"

import { cloudUrl, updateBaseUrl } from "@/api"
import { KButton, KIcon, KInput, KModal, KText } from "@/components/ui"
import { useHostOption, useHostUrl } from "@/storage/host"
import { constants } from "@/theme"

type SelectHostModalProps = {
  children: React.ReactNode
}

export function SelectHostModal({ children }: SelectHostModalProps) {
  const { t } = useTranslation()
  const [hostOption, hostOptionMutation] = useHostOption()
  const [hostUrl, hostUrlMutation] = useHostUrl()

  return (
    <KModal trigger={children}>
      <View style={{ gap: constants.spacing[3] }}>
        <KButton
          onPress={() => {
            hostOptionMutation.mutate("cloud")
          }}
          variant={hostOption.data === "cloud" ? "outline" : "ghost"}
          align="left"
          style={styles.selectButton}
        >
          <KIcon size="slot">
            <CloudIcon />
          </KIcon>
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
          <KIcon size="slot">
            <ServerIcon />
          </KIcon>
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
          if (hostOption.data === "cloud") {
            updateBaseUrl(cloudUrl)
          } else {
            updateBaseUrl(hostUrl.data ?? "")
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
