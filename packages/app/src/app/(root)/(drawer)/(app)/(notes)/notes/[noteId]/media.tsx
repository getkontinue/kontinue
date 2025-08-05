import { ScrollView, StyleSheet, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { useLocalSearchParams } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KText } from "@/components/ui"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants } from "@/theme"
import { select } from "@/util/display"

type NoteMediaResponse = components["schemas"]["NoteMediaResponse"]

export default function MediaScreen() {
  const headerHeight = useHeaderHeight()
  const { noteId } = useLocalSearchParams<{ noteId: string }>()

  const noteMediaOptions = $api.queryOptions("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })

  const generateSignedUploadUrl = $api.useMutation("post", "/notes/{id}/media/signed-upload")

  const finishUpload = $api.useMutation("post", "/uploads/finish/{id}")

  const deleteMedia = $api.useMutation("delete", "/notes/{id}/media/{media_id}", {
    onSuccess: () => {
      $api.invalidateQueries(noteMediaOptions)
    },
  })

  const handleMediaUpload = async (file: { uri: string; type: string; name: string; size: number }) => {
    try {
      // Step 1: Generate signed upload URL
      const signedUrlResponse = await generateSignedUploadUrl.mutateAsync({
        params: { path: { id: noteId } },
        body: {
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
        },
      })

      // Step 2: Upload file to signed URL
      const fileResponse = await fetch(file.uri)
      const fileBlob = await fileResponse.blob()

      const uploadResponse = await fetch(signedUrlResponse.upload_url, {
        method: signedUrlResponse.method,
        headers: signedUrlResponse.headers,
        body: fileBlob,
      })

      if (!uploadResponse.ok) {
        const text = await uploadResponse.text()
        throw new Error(`Upload failed: ${text}`)
      }

      await finishUpload.mutateAsync({
        params: { path: { id: signedUrlResponse.media_id } },
      })

      // Invalidate queries to refresh the media list
      $api.invalidateQueries(noteMediaOptions)
    } catch (error) {
      console.error("Failed to upload media:", error)
      throw error
    }
  }

  const handleMediaDelete = async (mediaId: string) => {
    try {
      await deleteMedia.mutateAsync({
        params: { path: { id: noteId, media_id: mediaId } },
      })
    } catch (error) {
      console.error("Failed to delete media:", error)
    }
  }

  const handleMediaPress = (media: NoteMediaResponse) => {
    // TODO: Implement media preview/download
    console.log("Media pressed:", media)
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          flex: 1,
          paddingTop: select({ mobile: headerHeight + TopTabsHeight, desktop: TopTabsHeight }),
        }}
      >
        <KText>Media Screen</KText>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: constants.spacing[4],
  },
})
