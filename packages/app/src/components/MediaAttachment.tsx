import React from "react"
import { Alert, Image, Pressable, StyleSheet, View } from "react-native"

import type { components } from "@/api/openapi"
import { KIcon, KText } from "@/components/ui"
import { constants } from "@/theme"
import { useTheme } from "@/theme/useTheme"

type TaskMediaResponse = components["schemas"]["TaskMediaResponse"]

interface MediaAttachmentProps {
  media: TaskMediaResponse
  onDelete?: (mediaId: string) => void
  onPress?: (media: TaskMediaResponse) => void
}

export function MediaAttachment({ media, onDelete, onPress }: MediaAttachmentProps) {
  const theme = useTheme()

  const handleDelete = () => {
    Alert.alert("Delete Media", `Are you sure you want to delete "${media.file_name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => onDelete?.(media.id),
      },
    ])
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / k ** i).toFixed(2)) + " " + sizes[i]
  }

  if (media.file_type === "image") {
    return (
      <View style={styles.imageContainer}>
        <Pressable
          style={[styles.imageWrapper, { borderColor: theme.grayScaleAlpha[5] }]}
          onPress={() => onPress?.(media)}
        >
          <Image source={{ uri: media.file_path }} style={styles.image} resizeMode="cover" />
        </Pressable>
        {onDelete && (
          <Pressable style={[styles.deleteButton, { backgroundColor: theme.grayScale[0] }]} onPress={handleDelete}>
            <KIcon name="X" size="slot" style={{ tintColor: theme.grayScale[8] }} />
          </Pressable>
        )}
      </View>
    )
  }

  return (
    <Pressable
      style={[
        styles.fileContainer,
        {
          backgroundColor: theme.grayScaleAlpha[2],
          borderColor: theme.grayScaleAlpha[5],
        },
      ]}
      onPress={() => onPress?.(media)}
    >
      <View style={styles.fileIcon}>
        <KIcon name="Attachment" size="regular" style={{ tintColor: theme.grayScale[7] }} />
      </View>
      <View style={styles.fileInfo}>
        <KText style={[styles.fileName, { color: theme.grayScale[11] }]}>{media.file_name}</KText>
        <KText style={[styles.fileSize, { color: theme.grayScale[7] }]}>
          {formatFileSize(media.file_size)} • {media.mime_type}
        </KText>
      </View>
      {onDelete && (
        <Pressable style={styles.fileDeleteButton} onPress={handleDelete}>
          <KIcon name="X" size="slot" style={{ tintColor: theme.grayScale[7] }} />
        </Pressable>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  imageContainer: {
    position: "relative",
    width: 80,
    height: 80,
  },
  imageWrapper: {
    width: 80,
    height: 80,
    borderRadius: constants.radii[2],
    borderWidth: 1,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  deleteButton: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  fileContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: constants.spacing[3],
    borderRadius: constants.radii[2],
    borderWidth: 1,
    gap: constants.spacing[3],
    minHeight: 60,
  },
  fileIcon: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  fileInfo: {
    flex: 1,
    gap: constants.spacing[1],
  },
  fileName: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.medium,
    lineHeight: constants.lineHeights[2],
  },
  fileSize: {
    fontSize: constants.fontSizes[1],
    lineHeight: constants.lineHeights[1],
  },
  fileDeleteButton: {
    padding: constants.spacing[1],
  },
})
