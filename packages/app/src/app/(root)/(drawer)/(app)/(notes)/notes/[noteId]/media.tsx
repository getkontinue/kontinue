import { StyleSheet, TouchableOpacity, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import * as FileSystem from "expo-file-system"
import { Image } from "expo-image"
import { router, useGlobalSearchParams } from "expo-router"

import { $api, baseUrl } from "@/api"
import type { components } from "@/api/openapi"
import { Grid } from "@/components/Grid"
import { MediaUpload } from "@/components/MediaUpload"
import { KIcon } from "@/components/ui"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants, useTheme } from "@/theme"
import { select } from "@/util/display"

type NoteMediaResponse = components["schemas"]["NoteMediaResponse"]

const numColumns = select({ mobile: 3, desktop: 5 })

export default function MediaScreen() {
  const theme = useTheme()
  const headerHeight = useHeaderHeight()
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()

  const noteMedia = $api.useQuery("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })
  const noteMediaOptions = $api.queryOptions("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })

  const generateSignedUploadUrl = $api.useMutation("post", "/notes/{id}/media/signed-upload")

  const finishUpload = $api.useMutation("post", "/uploads/finish/{id}")
  const failUpload = $api.useMutation("post", "/uploads/fail/{id}")

  const deleteMedia = $api.useMutation("delete", "/notes/{id}/media/{media_id}", {
    onSuccess: () => {
      $api.invalidateQueries(noteMediaOptions)
    },
  })

  const handleMediaUpload = async (file: { uri: string; type: string; name: string; size: number }) => {
    let mediaId: string = ""
    try {
      const signedUrlResponse = await generateSignedUploadUrl.mutateAsync({
        params: { path: { id: noteId } },
        body: {
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
        },
      })
      mediaId = signedUrlResponse.media_id

      // To deal with local device development we need to replace the literal url with what we have currently configured in the app
      let signedUrl = signedUrlResponse.upload_url
      if (__DEV__) {
        signedUrl = signedUrl.replace("http://localhost:3000", baseUrl)
      }

      const uploadResponse = await FileSystem.uploadAsync(signedUrl, file.uri, {
        httpMethod: signedUrlResponse.method as FileSystem.FileSystemAcceptedUploadHttpMethod,
        headers: signedUrlResponse.headers,
        uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        mimeType: file.type,
      })

      if (uploadResponse.status !== 200) {
        throw new Error(`Upload failed: ${uploadResponse.body}`)
      }

      await finishUpload.mutateAsync({
        params: { path: { id: signedUrlResponse.media_id } },
      })

      // Invalidate queries to refresh the media list
      $api.invalidateQueries(noteMediaOptions)
    } catch (error) {
      try {
        if (mediaId) {
          await failUpload.mutateAsync({
            params: { path: { id: mediaId } },
          })
        }
      } catch {}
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

  const images: Array<
    | (NoteMediaResponse & {
        isAddMedia?: never
      })
    | {
        isAddMedia: true
      }
  > = noteMedia.data?.filter((m) => m.file_type === "image") as NoteMediaResponse[]

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.container}>
        {noteMedia.data && (
          <Grid
            contentContainerStyle={{
              paddingTop: select({ mobile: headerHeight + TopTabsHeight, desktop: TopTabsHeight }),
            }}
            gap={constants.spacing[1]}
            numColumns={numColumns}
            data={images?.concat({
              isAddMedia: true,
            })}
            renderItem={({ item }) => {
              if (item.isAddMedia) {
                return (
                  <MediaUpload onUpload={handleMediaUpload}>
                    <View
                      style={[
                        styles.addingMedia,
                        {
                          borderColor: theme.grayScale[6],
                        },
                      ]}
                    >
                      <KIcon name="plus circle" size="regular" color={theme.grayScale[6]} />
                    </View>
                  </MediaUpload>
                )
              }
              return (
                <TouchableOpacity
                  onPress={() => {
                    router.push(`/media/${noteId}/${item.id}`)
                  }}
                  style={{ flex: 1 }}
                >
                  <Image source={{ uri: item.thumbnail_url || item.file_url }} style={{ flex: 1 }} contentFit="cover" />
                </TouchableOpacity>
              )
            }}
          />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: constants.spacing[2],
  },
  addingMedia: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    margin: constants.spacing[3],
    borderWidth: 1,
    borderRadius: constants.radii[6],
  },
})
