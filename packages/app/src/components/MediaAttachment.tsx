import React, { useState } from "react"
import { Image, Pressable, StyleSheet, TouchableHighlight, View } from "react-native"

import { CircleX, CircleXIcon, FileIcon } from "lucide-react-native"

import type { components } from "@/api/openapi"
import { KButton, KIcon, KListSection, KModal, KText } from "@/components/ui"
import { constants } from "@/theme"
import { useTheme } from "@/theme/useTheme"

type NoteMediaResponse = components["schemas"]["NoteMediaResponse"]

interface MediaAttachmentProps {
  media: NoteMediaResponse
  onDelete?: (mediaId: string) => void
  onPress?: (media: NoteMediaResponse) => void
}

export function MediaAttachment({ media, onDelete, onPress }: MediaAttachmentProps) {
  const theme = useTheme()
  const [deletePopupOpen, setDeletePopupOpen] = useState(false)

  const handleDelete = () => {
    setDeletePopupOpen(true)
  }

  const confirmDelete = () => {
    setDeletePopupOpen(false)
    onDelete?.(media.id)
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
          <Image source={{ uri: media.thumbnail_url || media.file_url }} style={styles.image} resizeMode="cover" />
        </Pressable>
        {onDelete && (
          <>
            <TouchableHighlight
              onPress={handleDelete}
              style={styles.deleteButton}
              underlayColor={theme.grayScaleAlpha[5]}
            >
              <KIcon size="slot">
                <CircleX />
              </KIcon>
            </TouchableHighlight>
            <KModal open={deletePopupOpen} onClose={() => setDeletePopupOpen(false)} trigger={<View />}>
              <KListSection title="Delete Media">
                <View style={styles.messageContainer}>
                  <KText>Are you sure you want to delete "{media.file_name}"?</KText>
                </View>
                <View style={styles.buttonContainer}>
                  <KButton variant="outline" onPress={() => setDeletePopupOpen(false)}>
                    <KText>Cancel</KText>
                  </KButton>
                  <KButton variant="outline" onPress={confirmDelete}>
                    <KText>Delete</KText>
                  </KButton>
                </View>
              </KListSection>
            </KModal>
          </>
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
        <KIcon size="regular" style={{ tintColor: theme.grayScale[7] }}>
          <FileIcon />
        </KIcon>
      </View>
      <View style={styles.fileInfo}>
        <KText style={[styles.fileName, { color: theme.grayScale[11] }]}>{media.file_name}</KText>
        <KText style={[styles.fileSize, { color: theme.grayScale[7] }]}>
          {formatFileSize(media.file_size)} • {media.mime_type}
        </KText>
      </View>
      {onDelete && (
        <>
          <Pressable style={styles.fileDeleteButton} onPress={handleDelete}>
            <KIcon size="slot" style={{ tintColor: theme.grayScale[7] }}>
              <CircleXIcon />
            </KIcon>
          </Pressable>
          <KModal open={deletePopupOpen} onClose={() => setDeletePopupOpen(false)} trigger={<View />}>
            <KListSection title="Delete Media">
              <View style={styles.messageContainer}>
                <KText>Are you sure you want to delete "{media.file_name}"?</KText>
              </View>
              <View style={styles.buttonContainer}>
                <KButton variant="outline" onPress={() => setDeletePopupOpen(false)}>
                  <KText>Cancel</KText>
                </KButton>
                <KButton variant="primary" onPress={confirmDelete}>
                  <KText>Delete</KText>
                </KButton>
              </View>
            </KListSection>
          </KModal>
        </>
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
  messageContainer: {
    paddingVertical: 16,
  },
  buttonContainer: {
    flexDirection: "row",
    gap: constants.spacing[3],
    justifyContent: "flex-end",
  },
})
