import { useState } from "react"
import { StyleSheet, View } from "react-native"

import { Image } from "expo-image"
import { Redirect, router } from "expo-router"
import { useTranslation } from "react-i18next"

import { $api } from "@/api"
import { KButton, KInput, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { v4 } from "@/util/uuid"

const LogoBlack = require("@/assets/images/logo/black_alpha/256.png")
const LogoWhite = require("@/assets/images/logo/white_alpha/256.png")

export default function FirstWorkspaceScreen() {
  const { t } = useTranslation()
  const theme = useTheme()

  const [workspaceName, setWorkspaceName] = useState("")

  const createWorkspaceMutation = $api.useMutation("post", "/workspaces", {
    onMutate: (payload) => {
      console.log("Creating workspace", payload)
      $api.setQueryData("get", "/users/me", (oldData) =>
        oldData
          ? {
              ...oldData,
              current_workspace: payload.body.id,
            }
          : undefined,
      )
      const newWorkspace = {
        id: payload.body.id || v4(),
        name: payload.body.name,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      $api.setQueryData("get", "/workspaces", (oldData) => {
        return mapItemIntoList(newWorkspace, "id", { behaviour: "append" })(oldData)
      })
      setWorkspaceName("")
      router.replace("/")

      return newWorkspace
    },
    onSuccess: (data) => {
      $api.setQueryData("get", "/workspaces", mapItemIntoList(data, "id"))
    },
    onError: (error) => {
      console.error("Error creating workspace:", error)
    },
  })

  const { me } = useMe()
  if (me?.current_workspace) {
    return <Redirect href="/(root)/(app)/(drawer)/(tabs)" />
  }

  const handleContinue = () => {
    createWorkspaceMutation.mutate({ body: { id: v4(), name: workspaceName } })
  }

  return (
    <View style={styles.content}>
      <View>
        <Image source={theme.appearance === "light" ? LogoBlack : LogoWhite} style={styles.logo} contentFit="contain" />
      </View>

      <View style={styles.formContainer}>
        <View style={{ gap: constants.spacing[1] }}>
          <KText style={styles.title}>{t("workspace.create-first.no-workspaces-yet")}</KText>
          <KText style={styles.text}>{t("workspace.create-first.message1")}</KText>
          <KText style={styles.text}>{t("workspace.create-first.message2")}</KText>
        </View>

        <KInput
          placeholder={t("workspace.create-first.enter-name")}
          value={workspaceName}
          onChangeText={setWorkspaceName}
          keyboardType="default"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <KButton onPress={handleContinue} loading={createWorkspaceMutation.isPending} disabled={!workspaceName}>
          <KText>{t("workspace.create-and-continue")}</KText>
        </KButton>
      </View>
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
  title: {
    fontSize: constants.fontSizes[4],
    fontWeight: constants.fontWeights.bold,
  },
  text: {
    fontSize: constants.fontSizes[3],
  },
})
