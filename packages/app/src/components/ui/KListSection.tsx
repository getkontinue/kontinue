import type React from "react"
import { StyleSheet, View } from "react-native"

import { constants } from "@/theme"

import { KText } from "./KText"

interface KListSectionProps {
  title?: string
  children: React.ReactNode
  style?: object
}

export function KListSection({ title, children, style }: KListSectionProps) {
  return (
    <View style={[styles.container, style]}>
      {title && <KText style={styles.title}>{title}</KText>}
      <View style={styles.content}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  title: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 16,
  },
  content: {
    backgroundColor: "#FFFFFF",
    borderRadius: constants.spacing[2],
    borderWidth: 1,
    borderColor: "#E5E5E7",
  },
})
