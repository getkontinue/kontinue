import React from "react"
import { View } from "react-native"

import { CheckIcon, CheckSquareIcon, FileTextIcon } from "lucide-react-native"

import { constants } from "@/theme"

import { KIcon, KLabel, KListItem, KListSection, KText } from "./ui"
import type { KLabelProps } from "./ui/KLabel"
import { KModal, useModal } from "./ui/KModal"

export type NoteTypeOption = "note" | "task"

type NoteTypeProps = Omit<KLabelProps, "children"> & {
  noteType: NoteTypeOption
  onChange?: (noteType: NoteTypeOption) => void
}

export const noteTypeOptions = {
  note: {
    label: "Note",
    icon: FileTextIcon,
    description: "A general note for documentation or information",
  },
  task: {
    label: "Task",
    icon: CheckSquareIcon,
    description: "A task that can be completed or checked off",
  },
} as const

function NoteTypeModal({
  noteType,
  onChange,
}: {
  noteType: NoteTypeOption
  onChange?: (noteType: NoteTypeOption) => void
}) {
  const modal = useModal()

  return (
    <KListSection>
      {(Object.keys(noteTypeOptions) as NoteTypeOption[]).map((type) => {
        const option = noteTypeOptions[type]
        const isSelected = noteType === type
        console.log(noteTypeOptions, type, option)

        return (
          <KListItem
            key={type}
            onPress={() => {
              onChange?.(type)
              modal.close()
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
              <KIcon size="slot" color={isSelected ? "#007AFF" : "#6B7280"}>
                <option.icon />
              </KIcon>
              <View style={{ flex: 1 }}>
                <KText style={{ fontSize: 16 }}>{option.label}</KText>
                <KText style={{ fontSize: 14, color: "#6B7280", marginTop: 2 }}>{option.description}</KText>
              </View>
              {isSelected && (
                <KIcon size="slot" color="#007AFF">
                  <CheckIcon />
                </KIcon>
              )}
            </View>
          </KListItem>
        )
      })}
    </KListSection>
  )
}

export function NoteTypePicker({ noteType, onChange, ...props }: NoteTypeProps) {
  const option = noteTypeOptions[noteType]

  return (
    <KModal
      title="Select Note Type"
      description="Choose how this note should be categorized"
      trigger={
        <KLabel {...props}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[1] }}>
            <KIcon size="slot">
              <option.icon />
            </KIcon>
            <KText>{option.label}</KText>
          </View>
        </KLabel>
      }
    >
      <NoteTypeModal noteType={noteType} onChange={onChange} />
    </KModal>
  )
}
