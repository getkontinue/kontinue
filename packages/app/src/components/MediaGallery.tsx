import React from "react"
import { ScrollView, StyleSheet, View } from "react-native"

import type { components } from "@/api/openapi"
import { KText } from "@/components/ui"
import { constants } from "@/theme"
import { useTheme } from "@/theme/useTheme"

import { MediaAttachment } from "./MediaAttachment"

type NoteMediaResponse = components["schemas"]["NoteMediaResponse"]

interface MediaGalleryProps {
  media: NoteMediaResponse[]
  onDeleteMedia?: (mediaId: string) => void
  onMediaPress?: (media: NoteMediaResponse) => void
}

export function MediaGallery({ media, onDeleteMedia, onMediaPress }: MediaGalleryProps) {
  const theme = useTheme()

  if (media.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <KText style={[styles.emptyText, { color: theme.grayScale[7] }]}>No media attachments</KText>
      </View>
    )
  }

  const images = media.filter((m) => m.file_type === "image")
  const files = media.filter((m) => m.file_type === "file")

  return (
    <View style={styles.container}>
      {images.length > 0 && (
        <View style={styles.section}>
          <KText style={[styles.sectionTitle, { color: theme.grayScale[9] }]}>Images ({images.length})</KText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imagesContainer}>
            {images.map((mediaItem) => (
              <MediaAttachment key={mediaItem.id} media={mediaItem} onDelete={onDeleteMedia} onPress={onMediaPress} />
            ))}
          </ScrollView>
        </View>
      )}

      {files.length > 0 && (
        <View style={styles.section}>
          <KText style={[styles.sectionTitle, { color: theme.grayScale[9] }]}>Files ({files.length})</KText>
          <View style={styles.filesContainer}>
            {files.map((mediaItem) => (
              <MediaAttachment key={mediaItem.id} media={mediaItem} onDelete={onDeleteMedia} onPress={onMediaPress} />
            ))}
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: constants.spacing[4],
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: constants.spacing[6],
  },
  emptyText: {
    fontSize: constants.fontSizes[2],
    fontStyle: "italic",
  },
  section: {
    gap: constants.spacing[3],
  },
  sectionTitle: {
    fontSize: constants.fontSizes[2],
    fontWeight: constants.fontWeights.medium,
    lineHeight: constants.lineHeights[2],
  },
  imagesContainer: {
    paddingHorizontal: constants.spacing[1],
    gap: constants.spacing[3],
  },
  filesContainer: {
    gap: constants.spacing[2],
  },
})
