import React, { useState } from "react"
import { ScrollView, View } from "react-native"

import { UserPlus, X } from "lucide-react-native"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { Avatar } from "@/components/Avatar"
import { KButton, KIcon, KInput, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { useModal } from "@/components/ui/KModal"
import { constants, useTheme } from "@/theme"

type Note = components["schemas"]["NoteResponse"]

interface NoteMembersProps {
  noteId: string
  members?: Note["members"]
  onMembersChange?: () => void
}

interface AddMemberModalProps {
  noteId: string
  assignedMembers?: Note["members"]
  onMemberAdded?: () => void
}

function AddMemberModal({ noteId, assignedMembers = [], onMemberAdded }: AddMemberModalProps) {
  const modal = useModal()
  const [searchTerm, setSearchTerm] = useState("")

  const workspaceUsers = $api.useQuery("get", "/workspaces/users")

  const assignUser = $api.useMutation("post", "/notes/{id}/assign", {
    onSuccess: () => {
      modal.close()
      setSearchTerm("")
      onMemberAdded?.()
    },
  })

  // Filter out already assigned users and apply search
  const availableUsers =
    workspaceUsers.data?.filter((user) => {
      const isAlreadyAssigned = assignedMembers.some((assigned) => assigned.id === user.id)
      const matchesSearch =
        !searchTerm ||
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())

      return !isAlreadyAssigned && matchesSearch
    }) || []

  return (
    <View style={{ maxHeight: 500, gap: constants.spacing[3] }}>
      <ScrollView contentContainerStyle={{ gap: constants.spacing[3] }}>
        <KInput placeholder="Search users..." value={searchTerm} onChangeText={setSearchTerm} />
        <KListSection>
          {availableUsers.map((user) => (
            <KListItem
              key={user.id}
              onPress={() => {
                if (!assignUser.isPending) {
                  assignUser.mutate({
                    params: { path: { id: noteId } },
                    body: { user_id: user.id },
                  })
                }
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
                <Avatar name={user.name} avatar={user.avatar} size="slot" />
                <View style={{ flex: 1 }}>
                  <KText style={{ fontSize: 16, fontWeight: "500" }}>{user.name}</KText>
                  <KText style={{ fontSize: 14, color: "#6B7280", marginTop: 2 }}>{user.email}</KText>
                  <KText style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>{user.roles.join(", ")}</KText>
                </View>
                {assignUser.isPending && <KText style={{ fontSize: 12, color: "#6B7280" }}>Adding...</KText>}
              </View>
            </KListItem>
          ))}
          {availableUsers.length === 0 && searchTerm && (
            <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
              <KText style={{ color: "#6B7280" }}>No users found</KText>
            </View>
          )}
          {availableUsers.length === 0 && !searchTerm && (
            <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
              <KText style={{ color: "#6B7280" }}>All workspace users are already assigned</KText>
            </View>
          )}
        </KListSection>
      </ScrollView>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: constants.spacing[2] }}>
        <KButton variant="soft" onPress={modal.close}>
          <KText>Done</KText>
        </KButton>
      </View>
    </View>
  )
}

export function NoteMembers({ noteId, members = [], onMembersChange }: NoteMembersProps) {
  const theme = useTheme()
  const currentUser = $api.useQuery("get", "/users/me")

  const assignUser = $api.useMutation("post", "/notes/{id}/assign", {
    onSuccess: () => {
      onMembersChange?.()
    },
  })

  const unassignUser = $api.useMutation("post", "/notes/{id}/unassign", {
    onSuccess: () => {
      onMembersChange?.()
    },
  })

  const handleUnassignUser = (userId: string) => {
    unassignUser.mutate({
      params: { path: { id: noteId } },
      body: { user_id: userId },
    })
  }

  const handleAssignSelf = () => {
    if (currentUser.data?.id) {
      assignUser.mutate({
        params: { path: { id: noteId } },
        body: { user_id: currentUser.data.id },
      })
    }
  }

  // Check if current user is already assigned
  const isCurrentUserAssigned = currentUser.data?.id && members.some((user) => user.id === currentUser.data?.id)

  return (
    <KListSection title="Members">
      {members.map((user) => (
        <KListItem key={user.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
            <Avatar name={user.name} avatar={user.avatar} size="slot" />
            <View style={{ flex: 1 }}>
              <KText style={{ fontSize: 16, fontWeight: "500" }}>{user.name}</KText>
              <KText style={{ fontSize: 14, color: "#6B7280", marginTop: 2 }}>{user.email}</KText>
            </View>
            <KButton
              variant="ghost"
              size="slot"
              onPress={() => handleUnassignUser(user.id)}
              disabled={unassignUser.isPending}
            >
              <KText>{unassignUser.isPending ? "Removing..." : "Remove"}</KText>
            </KButton>
          </View>
        </KListItem>
      ))}

      {members.length === 0 && (
        <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
          <KText style={{ color: "#6B7280", textAlign: "center" }}>
            No members assigned yet.{"\n"}Add members to collaborate on this note.
          </KText>
        </View>
      )}

      {currentUser.data && !isCurrentUserAssigned ? (
        <KListItem>
          <KButton
            variant="ghost"
            size="slot"
            onPress={handleAssignSelf}
            disabled={assignUser.isPending}
            style={{ width: "100%", justifyContent: "flex-start" }}
            icon
          >
            <View
              style={{
                width: "100%",
                flexDirection: "row",
                alignItems: "center",
                gap: constants.spacing[3],
              }}
            >
              <Avatar name={currentUser.data.name} avatar={currentUser.data.avatar} size="slot" />
              <View style={{ flex: 1 }}>
                <KText>{assignUser.isPending ? "Assigning..." : "Assign self"}</KText>
              </View>
            </View>
          </KButton>
        </KListItem>
      ) : null}

      <KListItem>
        <KModal
          title="Assign member"
          description="Assign a team member to this note"
          trigger={
            <View
              style={{
                width: "100%",
                flexDirection: "row",
                alignItems: "center",
                gap: constants.spacing[3],
              }}
            >
              <KIcon size="slot" color={theme.accentScale[8]}>
                <UserPlus />
              </KIcon>
              <KText style={{ color: theme.accentScale[8] }}>Assign member</KText>
            </View>
          }
        >
          <AddMemberModal noteId={noteId} assignedMembers={members} onMemberAdded={() => onMembersChange?.()} />
        </KModal>
      </KListItem>
    </KListSection>
  )
}
