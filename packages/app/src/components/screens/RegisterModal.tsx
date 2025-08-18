import { useState } from "react"
import { StyleSheet, View } from "react-native"

import { router } from "expo-router"
import { useTranslation } from "react-i18next"

import { $api } from "@/api"
import { KButton, KInput, KModal, KText } from "@/components/ui"
import { constants } from "@/theme"

type RegisterModalProps = {
  children: React.ReactNode
}

export function RegisterModal({ children }: RegisterModalProps) {
  const { t } = useTranslation()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [repeatPassword, setRepeatPassword] = useState("")

  const meOptions = $api.queryOptions("get", "/users/me")

  const registerMutation = $api.useMutation("post", "/users/register", {
    onSuccess: () => {
      $api.invalidateQueries(meOptions)
      setTimeout(() => {
        router.replace("/(root)/(drawer)/(app)/(tabs)/(home)")
      }, 500)
    },
  })

  const handleContinue = () => {
    registerMutation.mutate({ body: { email, password, name } })
  }

  return (
    <KModal trigger={children}>
      <View style={styles.formContainer}>
        <View style={{ gap: constants.spacing[1] }}>
          <KText style={styles.emailLabel}>{t("auth.name")}</KText>
          <KInput placeholder={t("auth.enter-name")} value={name} onChangeText={setName} />
        </View>
        <View style={{ gap: constants.spacing[1] }}>
          <KText style={styles.emailLabel}>{t("generic.email")}</KText>
          <KInput
            placeholder="email@example.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={{ gap: constants.spacing[1] }}>
          <KText style={styles.emailLabel}>{t("auth.password")}</KText>
          <KInput placeholder={t("auth.enter-password")} value={password} onChangeText={setPassword} secureTextEntry>
            <KInput.Slot />
          </KInput>

          <KInput
            placeholder={t("auth.enter-password")}
            value={repeatPassword}
            onChangeText={setRepeatPassword}
            secureTextEntry
          >
            <KInput.Slot />
          </KInput>
        </View>

        <View style={{ gap: constants.spacing[2] }}>
          <KButton
            onPress={handleContinue}
            loading={registerMutation.isPending}
            disabled={!name || !email || !password || !repeatPassword || password !== repeatPassword}
          >
            <KText>{t("auth.register")}</KText>
          </KButton>
        </View>
      </View>
    </KModal>
  )
}

const styles = StyleSheet.create({
  formContainer: {
    gap: constants.spacing[5],
  },
  emailLabel: {
    fontSize: constants.fontSizes[3],
  },
})
