import React from "react"
import { StyleSheet, View, type ViewStyle } from "react-native"

import { Image } from "expo-image"

import { KText } from "@/components/ui"
import { constants } from "@/theme"

interface AvatarProps {
  name: string
  avatar?: string | null
  size?: "regular" | "slot" | "slot-slot"
  style?: ViewStyle
}

const sizeMap = {
  regular: constants.spacing[6],
  slot: constants.spacing[5],
  "slot-slot": constants.spacing[4],
} as const

const textSizeMap = {
  regular: 14,
  slot: 12,
  "slot-slot": 10,
} as const

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase())
    .slice(0, 2)
    .join("")
}

function getBackgroundColor(name: string): string {
  // Generate a consistent color based on the name
  const colors = [
    "#FF6B6B",
    "#4ECDC4",
    "#45B7D1",
    "#96CEB4",
    "#FECA57",
    "#FFA8E2",
    "#A8E6CF",
    "#FFB347",
    "#87CEEB",
    "#DDA0DD",
    "#98D8C8",
    "#F7DC6F",
    "#BB8FCE",
    "#85C1E9",
    "#F8C471",
  ]

  const hash = name.split("").reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc)
  }, 0)

  return colors[Math.abs(hash) % colors.length]
}

export function Avatar({ name, avatar, size = "regular", style }: AvatarProps) {
  const dimension = sizeMap[size]
  const fontSize = textSizeMap[size]
  const initials = getInitials(name)
  const backgroundColor = getBackgroundColor(name)

  const containerStyle = [
    styles.container,
    {
      width: dimension,
      height: dimension,
      borderRadius: dimension / 2,
      backgroundColor: avatar ? "transparent" : backgroundColor,
    },
    style,
  ]

  if (avatar) {
    return (
      <View style={containerStyle}>
        <Image
          source={{ uri: avatar }}
          style={[
            styles.image,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
            },
          ]}
          contentFit="cover"
        />
      </View>
    )
  }

  return (
    <View style={containerStyle}>
      <KText
        style={[
          styles.initials,
          {
            fontSize,
            lineHeight: fontSize * 1.2,
          },
        ]}
      >
        {initials}
      </KText>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    // Image styles are applied inline
  },
  initials: {
    color: "#FFFFFF",
    fontWeight: "600",
    textAlign: "center",
  },
})
