import type React from "react"
import { Children, isValidElement } from "react"
import { StyleSheet, View } from "react-native"

import { constants, useTheme } from "@/theme"

import { KText } from "./KText"

interface KListSectionProps {
  title?: string
  children: React.ReactNode
}

export function KListSection({ title, children }: KListSectionProps) {
  const theme = useTheme()

  return (
    <View>
      {title && <KText style={styles.title}>{title}</KText>}
      <View style={[styles.content, { backgroundColor: theme.grayScale[0], borderColor: theme.grayScaleAlpha[7] }]}>
        {Children.toArray(children).map((child, index) => {
          if (!isValidElement(child)) {
            return null
          }
          return (
            <View key={child.key || index}>
              {child}
              {index < Children.count(children) - 1 ? (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: theme.grayScaleAlpha[7],
                    marginHorizontal: constants.spacing[2],
                  }}
                />
              ) : null}
            </View>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  title: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: constants.spacing[1],
    marginLeft: constants.spacing[2],
  },
  content: {
    flexDirection: "column",
    borderRadius: constants.spacing[2],
    borderWidth: 1,
  },
})
