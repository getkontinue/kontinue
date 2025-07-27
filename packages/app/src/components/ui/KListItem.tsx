import type React from "react"
import { Pressable, StyleSheet, View } from "react-native"

import { constants } from "@/theme"

import { KText } from "./KText"

interface KListItemProps {
  title: string
  value?: string | React.ReactNode
  onPress?: () => void
  showChevron?: boolean
  isLast?: boolean
  children?: React.ReactNode
  style?: object
}

export function KListItem({
  title,
  value,
  onPress,
  showChevron = false,
  isLast = false,
  children,
  style,
}: KListItemProps) {
  const content = (
    <View style={[styles.container, !isLast && styles.borderBottom, style]}>
      <View style={styles.leftContent}>
        <KText style={styles.title}>{title}</KText>
      </View>
      <View style={styles.rightContent}>
        {children || (
          <>
            {typeof value === "string" ? <KText style={styles.value}>{value}</KText> : value}
            {showChevron && <KText style={styles.chevron}>›</KText>}
          </>
        )}
      </View>
    </View>
  )

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
        {content}
      </Pressable>
    )
  }

  return content
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: constants.spacing[7],
    paddingLeft: constants.spacing[4],
    paddingRight: constants.spacing[1],
    paddingVertical: constants.spacing[1],
  },
  borderBottom: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5E7",
  },
  leftContent: {
    flex: 1,
  },
  rightContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    justifyContent: "flex-start",
  },
  title: {
    fontSize: 16,
    color: "#000000",
    fontWeight: "400",
  },
  value: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "right",
    marginRight: 8,
  },
  chevron: {
    fontSize: 18,
    color: "#C7C7CC",
    fontWeight: "300",
  },
})
