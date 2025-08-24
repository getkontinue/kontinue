import React, { type ReactNode, useState } from "react"
import { StyleSheet, View, TouchableOpacity } from "react-native"

import { fetch } from "expo/fetch"
import { Image } from "expo-image"
import { ImageManipulator, SaveFormat } from "expo-image-manipulator"
import * as ImagePicker from "expo-image-picker"
import { Camera, User } from "lucide-react-native"

import { $api, baseUrl } from "@/api"
import type { components } from "@/api/openapi"
import { KButton, KIcon, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { useTheme } from "@/theme"
import { assetToBlob } from "@/util/fileUpload"

type MediaFileItem = { uri: string; type: string; name: string; size: number; file: File | undefined }
type UserAvatarUpdateResponse = components["schemas"]["UserAvatarUpdateResponse"]

interface AvatarUploadProps {
  currentAvatarUrl?: string | null
  onAvatarUpdated?: (avatarUrl: string | null) => void
  size?: number
}

export function AvatarUpload({ currentAvatarUrl, onAvatarUpdated, size = 80 }: AvatarUploadProps) {
  const theme = useTheme()
  const [isUploading, setIsUploading] = useState(false)
  const [popupOpen, setPopupOpen] = useState(false)
  const [permissionPopupOpen, setPermissionPopupOpen] = useState(false)
  const [errorPopupOpen, setErrorPopupOpen] = useState(false)
  const [permissionMessage, setPermissionMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")

  const generateSignedUploadUrl = $api.useMutation("post", "/avatar/signed-upload")
  const finishUpload = $api.useMutation("post", "/avatar/finish/{id}")
  const failUpload = $api.useMutation("post", "/uploads/fail/{id}")

  const handleAvatarUpload = async (file: MediaFileItem) => {
    // Always process as JPEG for avatars to ensure consistency and reduce size
    const image = await ImageManipulator.manipulate(file.uri).renderAsync()
    const img = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.8,
    })

    file.uri = img.uri

    const fileBlob = assetToBlob(file)
    if (!fileBlob) {
      throw new Error("Failed to convert asset to blob")
    }

    file.size = fileBlob.size
    file.name = fileBlob.name
    file.type = "image/jpeg"

    let mediaId: string = ""
    try {
      const signedUrlResponse = await generateSignedUploadUrl.mutateAsync({
        body: {
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
        },
      })
      mediaId = signedUrlResponse.media_id

      // Handle local development URL replacement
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

      const finishResponse = await finishUpload.mutateAsync({
        params: { path: { id: signedUrlResponse.media_id } },
      })

      // Update avatar URL and trigger callback
      if (onAvatarUpdated) {
        onAvatarUpdated(finishResponse.avatar)
      }

      // Invalidate user queries to refresh avatar
      $api.invalidateQueries({ queryKey: ["get", "/me"] })
    } catch (error) {
      try {
        if (mediaId) {
          await failUpload.mutateAsync({
            params: { path: { id: mediaId } },
          })
        }
      } catch {}
      console.error("Failed to upload avatar:", error)
      throw error
    }
  }

  const handleImagePicker = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()

      if (!permissionResult.granted) {
        setPermissionMessage("Please grant camera roll permissions to upload avatar.")
        setPermissionPopupOpen(true)
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true, // Enable editing for avatars
        aspect: [1, 1], // Square aspect ratio for avatars
        quality: 0.8,
      })

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0]
        setIsUploading(true)

        await handleAvatarUpload({
          uri: asset.uri,
          file: asset.file,
          type: asset.mimeType || asset.type || "image/jpeg",
          name: asset.fileName || `avatar_${Date.now()}.jpg`,
          size: asset.fileSize || 0,
        })
      }
    } catch (error) {
      console.error("Error picking image:", error)
      setErrorMessage("Failed to pick image")
      setErrorPopupOpen(true)
    } finally {
      setIsUploading(false)
    }
  }

  const handleCamera = async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync()

      if (!permissionResult.granted) {
        setPermissionMessage("Please grant camera permissions to take photos.")
        setPermissionPopupOpen(true)
        return
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true, // Enable editing for avatars
        aspect: [1, 1], // Square aspect ratio for avatars
        quality: 0.8,
      })

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0]
        setIsUploading(true)

        await handleAvatarUpload({
          uri: asset.uri,
          file: asset.file,
          type: asset.mimeType || asset.type || "image/jpeg",
          name: asset.fileName || `avatar_${Date.now()}.jpg`,
          size: asset.fileSize || 0,
        })
      }
    } catch (error) {
      console.error("Error taking photo:", error)
      setErrorMessage("Failed to upload photo")
      setErrorPopupOpen(true)
    } finally {
      setIsUploading(false)
    }
  }

  const handleOptionSelect = async (option: string) => {
    setPopupOpen(false)
    switch (option) {
      case "camera":
        await handleCamera()
        break
      case "photo":
        await handleImagePicker()
        break
    }
  }

  let avatarUrl = currentAvatarUrl
  if (avatarUrl && __DEV__) {
    avatarUrl = avatarUrl.replace("http://localhost:3000", baseUrl)
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={() => setPopupOpen(true)}
        disabled={isUploading}
        style={[
          styles.avatarContainer,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: theme.grayScale[3],
            borderColor: theme.grayScale[6],
          },
        ]}
      >
        {avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
            contentFit="cover"
          />
        ) : (
          <KIcon size="large" color={theme.grayScale[6]}>
            <User />
          </KIcon>
        )}
        {isUploading && (
          <View style={[styles.uploadingOverlay, { borderRadius: size / 2 }]}>
            <KText style={{ color: theme.colors.white }}>...</KText>
          </View>
        )}
      </TouchableOpacity>

      <KModal
        open={popupOpen}
        onOpen={() => setPopupOpen(true)}
        onClose={() => setPopupOpen(false)}
        title="Update avatar"
        description="Select how to update your avatar"
      >
        <KListSection>
          <KListItem onPress={() => handleOptionSelect("camera")}>
            <View style={styles.row}>
              <KIcon size="slot">
                <Camera />
              </KIcon>
              <KText>Take Photo</KText>
            </View>
          </KListItem>
          <KListItem onPress={() => handleOptionSelect("photo")}>
            <View style={styles.row}>
              <KIcon size="slot">
                <User />
              </KIcon>
              <KText>Choose Photo</KText>
            </View>
          </KListItem>
        </KListSection>
      </KModal>

      <KModal
        open={permissionPopupOpen}
        onClose={() => setPermissionPopupOpen(false)}
        title="Permission needed"
        description={permissionMessage}
      >
        <KButton onPress={() => setPermissionPopupOpen(false)}>
          <KText>Understood</KText>
        </KButton>
      </KModal>

      <KModal
        open={errorPopupOpen}
        onClose={() => setErrorPopupOpen(false)}
        title="An error occurred"
        description={errorMessage}
      >
        <KButton onPress={() => setErrorPopupOpen(false)}>
          <KText>Understood</KText>
        </KButton>
      </KModal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  avatarContainer: {
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  avatar: {
    // Image styles applied inline for proper sizing
  },
  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
})