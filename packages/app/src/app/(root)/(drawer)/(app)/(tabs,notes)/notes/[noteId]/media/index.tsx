import { StyleSheet, TouchableOpacity, View } from "react-native"

import { fetch } from "expo/fetch"
import { Image } from "expo-image"
import { ImageManipulator, SaveFormat } from "expo-image-manipulator"
import { router, useGlobalSearchParams } from "expo-router"
import { PlusCircleIcon } from "lucide-react-native"

import { $api, baseUrl } from "@/api"
import type { components } from "@/api/openapi"
import { Grid } from "@/components/Grid"
import { type MediaFileItem, MediaUpload } from "@/components/MediaUpload"
import { KIcon } from "@/components/ui"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants, useTheme } from "@/theme"
import { select } from "@/util/display"
import { assetToBlob } from "@/util/fileUpload"

type NoteMediaResponse = components["schemas"]["NoteMediaResponse"]

const numColumns = select({ mobile: 3, desktop: 5 })

export default function MediaScreen() {
  const theme = useTheme()
  const scrollInsets = usePlatformScrollInsets()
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

  const handleMediaUpload = async (file: MediaFileItem) => {
    const isImage = file.type.startsWith("image/")
    if (isImage) {
      const image = await ImageManipulator.manipulate(file.uri).renderAsync()
      const img = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.85,
      })

      file.uri = img.uri
    }

    const fileBlob = assetToBlob(file)
    if (!fileBlob) {
      throw new Error("Failed to convert asset to blob")
    }
    if (isImage) {
      file.size = fileBlob.size
      file.name = fileBlob.name
      file.type = "image/jpeg"
    }

    console.log(file)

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

      const uploadResponse = await fetch(signedUrl, {
        method: signedUrlResponse.method,
        headers: signedUrlResponse.headers,
        body: fileBlob,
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
              flex: 1,
              paddingTop: scrollInsets.top + TopTabsHeight,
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
                      <KIcon size="regular" color={theme.grayScale[6]}>
                        <PlusCircleIcon />
                      </KIcon>
                    </View>
                  </MediaUpload>
                )
              }

              let url = item.thumbnail_url || item.file_url
              if (__DEV__) {
                url = url.replace("http://localhost:3000", baseUrl)
              }

              return (
                <TouchableOpacity
                  onPress={() => {
                    router.push(`/notes/${noteId}/media/${item.id}`)
                  }}
                  style={{ flex: 1 }}
                >
                  <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="cover" />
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
