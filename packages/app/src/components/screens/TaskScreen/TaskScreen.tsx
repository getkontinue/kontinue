import React, { useState } from "react"
import { StyleSheet, View } from "react-native"

import { router } from "expo-router"
import { useTranslation } from "react-i18next"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { RichText } from "@/components/RichText/RichText"
import { Toolbar } from "@/components/RichText/Toolbar"
import { KButton, KInput, KModal, KText } from "@/components/ui"
import { constants } from "@/theme"

export type TaskScreenProps = {
  taskId: string
}

export function TaskScreen({ taskId }: TaskScreenProps) {
  const task = $api.useQuery("get", "/tasks/{id}", {
    params: { path: { id: taskId } },
  })

  const { t } = useTranslation()

  return (
    <View style={styles.container}>
      <KText>{task?.data?.title}</KText>
      <RichText />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
