import { useState } from "react"
import { StyleSheet, TouchableOpacity, View } from "react-native"

import { Image } from "expo-image"
import { Link, router } from "expo-router"
import { useTranslation } from "react-i18next"

import { $api } from "@/api"
import { KButton, KInput, KText } from "@/components/ui"
import { useHostOption } from "@/storage/host"
import { constants, useTheme } from "@/theme"
import { SecureTokenStorage } from "@/util/secureStorage"

const LogoBlack = require("@/assets/images/logo/black_alpha/256.png")
const LogoWhite = require("@/assets/images/logo/white_alpha/256.png")

export default function SignInScreen() {
  const { t } = useTranslation()
  const theme = useTheme()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [hostOption, hostOptionMutation] = useHostOption()

  const signInMutation = $api.useMutation("post", "/users/signin", {
    onSuccess: async (data) => {
      await SecureTokenStorage.setToken(data.access_token)
      $api.invalidateQueries("get", "/users/me")
      router.replace("/")
    },
  })

  const handleContinue = () => {
    signInMutation.mutate({ body: { email, password } })
  }

  return (
    <View style={styles.content}>
      <View>
        <Image source={theme.appearance === "light" ? LogoBlack : LogoWhite} style={styles.logo} contentFit="contain" />
      </View>

      <View style={styles.formContainer}>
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
          <KInput
            placeholder={t("auth.enter-password")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            onSubmitEditing={() => {
              handleContinue()
            }}
          >
            <KInput.Slot />
          </KInput>
        </View>

        <View style={{ gap: constants.spacing[2] }}>
          <KButton
            onPress={() => {
              router.push("/auth/register-modal")
            }}
            variant="soft"
            size="slot"
          >
            <KText>{t("auth.register")}</KText>
          </KButton>
          <KButton onPress={handleContinue} loading={signInMutation.isPending} disabled={!email || !password}>
            <KText>{t("auth.sign-in")}</KText>
          </KButton>
        </View>
      </View>

      <TouchableOpacity style={styles.cloudSelector}>
        <Link href="/auth/select-host-modal">
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <KText style={styles.cloudSelectorText}>
              {hostOption.data === "cloud" ? t("host.cloud") : t("host.hosted-instance")}
            </KText>
            <KText style={styles.dropdownArrow}>▼</KText>
          </View>
        </Link>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 20,
    justifyContent: "center",
    gap: constants.spacing[2],
  },
  logo: {
    width: 120,
    height: 120,
  },
  formContainer: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 12,
    padding: constants.spacing[5],
    gap: constants.spacing[5],
  },
  emailLabel: {
    fontSize: constants.fontSizes[3],
  },
  cloudSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  cloudSelectorText: {
    fontSize: 16,
    color: "#565656",
    marginRight: 8,
  },
  dropdownArrow: {
    fontSize: 12,
    color: "#565656",
  },
})
