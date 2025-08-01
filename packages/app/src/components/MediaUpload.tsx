import React, { useState } from "react"
import { StyleSheet, View } from "react-native"

import * as DocumentPicker from "expo-document-picker"
import * as ImagePicker from "expo-image-picker"
import { Camera, File, Image } from "lucide-react-native"

import { KButton, KIcon, KListItem, KListSection, KPopup, KText } from "@/components/ui"

interface MediaUploadProps {
  onUpload: (file: { uri: string; type: string; name: string; size: number }) => Promise<void>
  disabled?: boolean
}

export function MediaUpload({ onUpload, disabled = false }: MediaUploadProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [popupOpen, setPopupOpen] = useState(false)
  const [permissionPopupOpen, setPermissionPopupOpen] = useState(false)
  const [errorPopupOpen, setErrorPopupOpen] = useState(false)
  const [permissionMessage, setPermissionMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")

  const handleImagePicker = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()

      if (!permissionResult.granted) {
        setPermissionMessage("Please grant camera roll permissions to upload images.")
        setPermissionPopupOpen(true)
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.8,
      })

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0]
        setIsUploading(true)

        await onUpload({
          uri: asset.uri,
          type: asset.mimeType || asset.type || "image/jpeg",
          name: asset.fileName || `image_${Date.now()}.jpg`,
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
        allowsEditing: false,
        quality: 0.8,
      })

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0]
        setIsUploading(true)

        await onUpload({
          uri: asset.uri,
          type: asset.mimeType || asset.type || "image/jpeg",
          name: asset.fileName || `photo_${Date.now()}.jpg`,
          size: asset.fileSize || 0,
        })
      }
    } catch (error) {
      console.error("Error taking photo:", error)
      setErrorMessage("Failed to take photo")
      setErrorPopupOpen(true)
    } finally {
      setIsUploading(false)
    }
  }

  const handleDocumentPicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      })

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0]
        setIsUploading(true)

        await onUpload({
          uri: asset.uri,
          type: asset.mimeType || "application/octet-stream",
          name: asset.name,
          size: asset.size || 0,
        })
      }
    } catch (error) {
      console.error("Error picking document:", error)
      setErrorMessage("Failed to pick document")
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
      case "document":
        await handleDocumentPicker()
        break
    }
  }

  return (
    <View style={styles.container}>
      <KPopup
        open={popupOpen}
        onOpen={() => setPopupOpen(true)}
        onClose={() => setPopupOpen(false)}
        trigger={
          <KButton
            variant="outline"
            disabled={disabled || isUploading}
            loading={isUploading}
            onPress={() => setPopupOpen(true)}
          >
            <KIcon name="plus" size="slot" />
            <KText>Add Media</KText>
          </KButton>
        }
      >
        <KListSection title="Type of media to upload">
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
                <Image />
              </KIcon>
              <KText>Choose Photo</KText>
            </View>
          </KListItem>
          <KListItem onPress={() => handleOptionSelect("document")}>
            <View style={styles.row}>
              <KIcon size="slot">
                <File />
              </KIcon>
              <KText>Document/File</KText>
            </View>
          </KListItem>
        </KListSection>
      </KPopup>

      <KPopup open={permissionPopupOpen} onClose={() => setPermissionPopupOpen(false)} trigger={<View />}>
        <KListSection title="Permission needed">
          <View style={styles.messageContainer}>
            <KText>{permissionMessage}</KText>
          </View>
          <KButton onPress={() => setPermissionPopupOpen(false)}>
            <KText>OK</KText>
          </KButton>
        </KListSection>
      </KPopup>

      <KPopup open={errorPopupOpen} onClose={() => setErrorPopupOpen(false)} trigger={<View />}>
        <View style={styles.messageContainer}>
          <KText>{errorMessage}</KText>
        </View>
        <KButton onPress={() => setErrorPopupOpen(false)}>
          <KText>OK</KText>
        </KButton>
      </KPopup>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: "flex-start",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  messageContainer: {
    paddingVertical: 16,
  },
})
