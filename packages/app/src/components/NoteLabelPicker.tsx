import React, { useState } from "react"
import { ScrollView, View } from "react-native"

import { Plus, Tag, X } from "lucide-react-native"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KButton, KIcon, KInput, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { useModal } from "@/components/ui/KModal"
import { constants, useTheme } from "@/theme"

type Label = components["schemas"]["LabelResponse"]

interface NoteLabelPickerProps {
  noteId: string
  assignedLabels?: Label[]
  onLabelsChange?: () => void
  canCreateLabels?: boolean // Only admin/owner can create labels
}

interface AddLabelModalProps {
  noteId: string
  assignedLabels?: Label[]
  onLabelAdded?: () => void
  canCreateLabels?: boolean
}

interface CreateLabelModalProps {
  workspaceId: string
  onLabelCreated?: () => void
}

function CreateLabelModal({ workspaceId, onLabelCreated }: CreateLabelModalProps) {
  const modal = useModal()
  const [name, setName] = useState("")
  const [color, setColor] = useState("")

  const createLabelMutation = $api.useMutation("post", "/workspaces/{id}/labels", {
    onSuccess: () => {
      modal.close()
      setName("")
      setColor("")
      onLabelCreated?.()
    },
  })

  const predefinedColors = [
    "#EF4444", // red
    "#F97316", // orange
    "#EAB308", // yellow
    "#22C55E", // green
    "#06B6D4", // cyan
    "#3B82F6", // blue
    "#8B5CF6", // violet
    "#EC4899", // pink
  ]

  return (
    <View style={{ gap: constants.spacing[4] }}>
      <View style={{ gap: constants.spacing[3] }}>
        <KInput placeholder="Label name" value={name} onChangeText={setName} />

        <View style={{ gap: constants.spacing[2] }}>
          <KText style={{ fontSize: 14, fontWeight: "500" }}>Color</KText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: constants.spacing[2] }}>
            {predefinedColors.map((predefinedColor) => (
              <KButton
                key={predefinedColor}
                variant={color === predefinedColor ? "outline" : "ghost"}
                size="slot"
                onPress={() => setColor(predefinedColor)}
                style={{
                  width: constants.spacing[8],
                  height: constants.spacing[8],
                  backgroundColor: predefinedColor,
                  borderRadius: constants.spacing[1],
                  borderWidth: color === predefinedColor ? 2 : 0,
                  borderColor: "#FFFFFF",
                }}
              >
                <View />
              </KButton>
            ))}
          </View>
        </View>
      </View>

      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: constants.spacing[2] }}>
        <KModal.CloseButton>
          <KButton variant="outline">
            <KText>Cancel</KText>
          </KButton>
        </KModal.CloseButton>
        <KButton
          onPress={() => {
            if (name.trim()) {
              createLabelMutation.mutate({
                params: { path: { id: workspaceId } },
                body: { name: name.trim(), color: color || null },
              })
            }
          }}
          disabled={!name.trim() || createLabelMutation.isPending}
        >
          <KText>{createLabelMutation.isPending ? "Creating..." : "Create Label"}</KText>
        </KButton>
      </View>
    </View>
  )
}

function AddLabelModal({ noteId, assignedLabels = [], onLabelAdded, canCreateLabels }: AddLabelModalProps) {
  const modal = useModal()
  const [searchTerm, setSearchTerm] = useState("")

  const currentUser = $api.useQuery("get", "/users/me")
  const workspaceLabels = $api.useQuery(
    "get",
    "/workspaces/{id}/labels",
    {
      params: { path: { id: currentUser.data?.current_workspace! } },
    },
    {
      enabled: !!currentUser.data?.current_workspace,
    },
  )

  const assignLabelMutation = $api.useMutation("post", "/notes/{id}/add_label", {
    onSuccess: () => {
      setSearchTerm("")
      onLabelAdded?.()
    },
  })

  // Filter out already assigned labels and apply search
  const availableLabels =
    workspaceLabels.data?.filter((label) => {
      const isAlreadyAssigned = assignedLabels.some((assigned) => assigned.id === label.id)
      const matchesSearch = !searchTerm || label.name.toLowerCase().includes(searchTerm.toLowerCase())

      return !isAlreadyAssigned && matchesSearch
    }) || []

  return (
    <View style={{ maxHeight: 500, gap: constants.spacing[3] }}>
      <ScrollView contentContainerStyle={{ gap: constants.spacing[3] }}>
        <KInput placeholder="Search labels..." value={searchTerm} onChangeText={setSearchTerm} />

        <KListSection>
          {availableLabels.map((label) => (
            <KListItem
              key={label.id}
              onPress={() => {
                if (!assignLabelMutation.isPending) {
                  assignLabelMutation.mutate({
                    params: { path: { id: noteId } },
                    body: { label_id: label.id },
                  })
                }
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
                <View
                  style={{
                    width: constants.spacing[4],
                    height: constants.spacing[4],
                    borderRadius: constants.spacing[2],
                    backgroundColor: label.color || "#E5E7EB",
                  }}
                />
                <View style={{ flex: 1 }}>
                  <KText style={{ fontSize: 16, fontWeight: "500" }}>{label.name}</KText>
                </View>
                {assignLabelMutation.isPending && <KText style={{ fontSize: 12, color: "#6B7280" }}>Adding...</KText>}
              </View>
            </KListItem>
          ))}

          {availableLabels.length === 0 && (
            <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
              <KText style={{ color: "#6B7280" }}>No labels found</KText>
            </View>
          )}
        </KListSection>

        {canCreateLabels && currentUser.data?.current_workspace && (
          <KListItem>
            <KModal
              title="Create new label"
              description="Create a new label for this workspace"
              trigger={
                <View
                  style={{
                    width: "100%",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: constants.spacing[3],
                  }}
                >
                  <KIcon size="slot" color="#6B7280">
                    <Plus />
                  </KIcon>
                  <KText style={{ color: "#6B7280" }}>Create new label</KText>
                </View>
              }
            >
              <CreateLabelModal
                workspaceId={currentUser.data.current_workspace}
                onLabelCreated={() => {
                  workspaceLabels.refetch()
                }}
              />
            </KModal>
          </KListItem>
        )}
      </ScrollView>

      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: constants.spacing[2] }}>
        <KButton variant="soft" onPress={modal.close}>
          <KText>Done</KText>
        </KButton>
      </View>
    </View>
  )
}

export function NoteLabelPicker({
  noteId,
  assignedLabels = [],
  onLabelsChange,
  canCreateLabels,
}: NoteLabelPickerProps) {
  const theme = useTheme()

  const removeLabelMutation = $api.useMutation("post", "/notes/{id}/remove_label", {
    onSuccess: () => {
      onLabelsChange?.()
    },
  })

  const handleRemoveLabel = (labelId: string) => {
    removeLabelMutation.mutate({
      params: { path: { id: noteId } },
      body: { label_id: labelId },
    })
  }

  return (
    <KListSection title="Labels">
      {assignedLabels.map((label) => (
        <KListItem key={label.id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
            <View
              style={{
                width: constants.spacing[4],
                height: constants.spacing[4],
                borderRadius: constants.spacing[2],
                backgroundColor: label.color || "#E5E7EB",
              }}
            />
            <View style={{ flex: 1 }}>
              <KText style={{ fontSize: 16, fontWeight: "500" }}>{label.name}</KText>
            </View>
            <KButton
              variant="ghost"
              size="slot"
              onPress={() => handleRemoveLabel(label.id)}
              disabled={removeLabelMutation.isPending}
            >
              <KIcon size="slot-slot">
                <X />
              </KIcon>
            </KButton>
          </View>
        </KListItem>
      ))}

      {assignedLabels.length === 0 && (
        <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
          <KText style={{ color: "#6B7280", textAlign: "center" }}>
            No labels assigned yet.{"\n"}Add labels to categorize this note.
          </KText>
        </View>
      )}

      <KListItem>
        <KModal
          title="Assign label"
          description="Assign a label to this note"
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
                <Tag />
              </KIcon>
              <KText style={{ color: theme.accentScale[8] }}>Assign label</KText>
            </View>
          }
        >
          <AddLabelModal
            noteId={noteId}
            assignedLabels={assignedLabels}
            onLabelAdded={() => onLabelsChange?.()}
            canCreateLabels={canCreateLabels}
          />
        </KModal>
      </KListItem>
    </KListSection>
  )
}
