import React, { useState } from "react"
import { Alert, StyleSheet, View } from "react-native"

import * as DocumentPicker from "expo-document-picker"
import * as ImagePicker from "expo-image-picker"

import { KButton, KIcon, KText } from "@/components/ui"

interface MediaUploadProps {
  onUpload: (file: { uri: string; type: string; name: string }) => Promise<void>
  disabled?: boolean
}

export function MediaUpload({ onUpload, disabled = false }: MediaUploadProps) {
  const [isUploading, setIsUploading] = useState(false)

  const handleImagePicker = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()

      if (!permissionResult.granted) {
        Alert.alert("Permission needed", "Please grant camera roll permissions to upload images.")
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
        })
      }
    } catch (error) {
      console.error("Error picking image:", error)
      Alert.alert("Error", "Failed to pick image")
    } finally {
      setIsUploading(false)
    }
  }

  const handleCamera = async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync()

      if (!permissionResult.granted) {
        Alert.alert("Permission needed", "Please grant camera permissions to take photos.")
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
        })
      }
    } catch (error) {
      console.error("Error taking photo:", error)
      Alert.alert("Error", "Failed to take photo")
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
        })
      }
    } catch (error) {
      console.error("Error picking document:", error)
      Alert.alert("Error", "Failed to pick document")
    } finally {
      setIsUploading(false)
    }
  }

  const showUploadOptions = () => {
    Alert.alert("Add Media", "Choose what type of media to upload", [
      { text: "Cancel", style: "cancel" },
      { text: "Take Photo", onPress: handleCamera },
      { text: "Choose Photo", onPress: handleImagePicker },
      { text: "Document/File", onPress: handleDocumentPicker },
    ])
  }

  return (
    <View style={styles.container}>
      <KButton variant="outline" onPress={showUploadOptions} disabled={disabled || isUploading} loading={isUploading}>
        <KIcon name="Plus" size="slot" />
        <KText>Add Media</KText>
      </KButton>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: "flex-start",
  },
})
