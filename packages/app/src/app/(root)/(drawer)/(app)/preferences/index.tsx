import React, { useState } from "react"
import { Alert, ScrollView, StyleSheet, View } from "react-native"

import { $api } from "@/api"
import { AvatarUpload } from "@/components/AvatarUpload"
import { KButton, KInput, KListItem, KListSection, KText } from "@/components/ui"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { constants } from "@/theme/constants"
import { useTheme } from "@/theme/useTheme"

export default function SettingsScreen() {
  const theme = useTheme()
  const scrollInsets = usePlatformScrollInsets()

  const [email, setEmail] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)

  // Get current user data
  const userQuery = $api.useQuery("get", "/me")

  const handleAvatarUpdated = (avatarUrl: string | null) => {
    // Invalidate user query to refresh data
    $api.invalidateQueries({ queryKey: ["get", "/me"] })
  }

  const handleEmailUpdate = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter a valid email")
      return
    }

    try {
      setIsUpdating(true)
      // TODO: Call API to update email
      console.log("Email update:", email)
      Alert.alert("Success", "Email updated successfully")
      setEmail("")
    } catch (error) {
      Alert.alert("Error", "Failed to update email")
    } finally {
      setIsUpdating(false)
    }
  }

  const handlePasswordUpdate = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Error", "Please fill in all password fields")
      return
    }

    if (newPassword !== confirmPassword) {
      Alert.alert("Error", "New passwords do not match")
      return
    }

    if (newPassword.length < 8) {
      Alert.alert("Error", "New password must be at least 8 characters long")
      return
    }

    try {
      setIsUpdating(true)
      // TODO: Call API to update password
      console.log("Password update")
      Alert.alert("Success", "Password updated successfully")
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch (error) {
      Alert.alert("Error", "Failed to update password")
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.grayScale[1] }]}
      contentContainerStyle={{
        paddingTop: scrollInsets.top + constants.spacing[9],
        paddingBottom: scrollInsets.bottom + constants.spacing[4],
        paddingHorizontal: constants.spacing[3],
      }}
    >
      <View style={{ gap: constants.spacing[4] }}>
        <KListSection title="Avatar">
          <KListItem>
            <View style={styles.avatarSection}>
              <AvatarUpload
                currentAvatarUrl={userQuery.data?.avatar}
                onAvatarUpdated={handleAvatarUpdated}
                size={80}
              />
              <View style={{ flex: 1, marginLeft: constants.spacing[3] }}>
                <KText style={{ color: theme.grayScale[8] }}>
                  Tap your avatar to change it. Images will be automatically resized and cropped to fit.
                </KText>
              </View>
            </View>
          </KListItem>
        </KListSection>

        <KListSection title="Email">
          <KListItem>
            <View style={styles.formSection}>
              <KInput
                value={email}
                onChangeText={setEmail}
                placeholder="Enter new email address"
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isUpdating}
              />
              <KButton
                variant="primary"
                onPress={handleEmailUpdate}
                disabled={isUpdating || !email.trim()}
                loading={isUpdating}
              >
                <KText>Update Email</KText>
              </KButton>
            </View>
          </KListItem>
        </KListSection>

        <KListSection title="Password">
          <KListItem>
            <View style={styles.formSection}>
              <KText>Current Password</KText>
              <KInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Enter current password"
                secureTextEntry
                editable={!isUpdating}
              />

              <KText>New Password</KText>
              <KInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Enter new password"
                secureTextEntry
                editable={!isUpdating}
              />
              <KInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm new password"
                secureTextEntry
                editable={!isUpdating}
              />

              <KButton
                variant="primary"
                onPress={handlePasswordUpdate}
                disabled={isUpdating || !currentPassword || !newPassword || !confirmPassword}
                loading={isUpdating}
              >
                <KText>Update Password</KText>
              </KButton>
            </View>
          </KListItem>
        </KListSection>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  avatarSection: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: constants.spacing[2],
  },
  formSection: {
    flex: 1,
    alignItems: "flex-start",
    gap: constants.spacing[3],
    padding: constants.spacing[2],
  },
})
