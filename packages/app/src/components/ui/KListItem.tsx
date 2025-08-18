import type React from "react"
import { Children, isValidElement } from "react"
import { Pressable, StyleSheet, View } from "react-native"

import { constants } from "@/theme"

import { KText } from "./KText"

interface KListItemProps {
  onPress?: () => void
  showChevron?: boolean
  isLast?: boolean
  children: React.ReactNode
}

export function KListItem({ onPress, showChevron = false, children }: KListItemProps) {
  const content = (
    <View style={styles.container}>
      {Children.map(children, (child, index) => {
        if (!isValidElement(child)) {
          return null
        }
        return (
          <View key={child.key || index} style={styles.item}>
            {child}
          </View>
        )
      })}
      {showChevron && (
        <View style={styles.chevronContainer}>
          <KText style={styles.chevron}>›</KText>
        </View>
      )}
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
    width: "100%",
    minHeight: constants.spacing[8],
    paddingLeft: constants.spacing[2],
    paddingRight: constants.spacing[2],
    paddingVertical: constants.spacing[2],
  },
  chevronContainer: {
    marginLeft: "auto",
    flex: 1,
  },
  chevron: {
    fontSize: 24,
    color: "#C7C7CC",
    fontWeight: "300",
  },
  item: {
    flex: 1,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
})

KListItem.RowStyle = styles.row
