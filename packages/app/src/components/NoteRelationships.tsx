import React, { useState } from "react"
import { ScrollView, StyleSheet, View } from "react-native"

import { router } from "expo-router"
import { CableIcon } from "lucide-react-native"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions, notesParams } from "@/api/queries"
import { KButton, KCheckbox, KIcon, KInput, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { useModal } from "@/components/ui/KModal"
import type { Pagination } from "@/hooks/usePaginatedData"
import { constants, useTheme } from "@/theme"

import { NoteItem } from "./NoteItem"

type NoteRelation = components["schemas"]["NoteRelationResponse"]
type Note = components["schemas"]["NoteResponse"]

const RELATION_TYPES = {
  related: {
    label: "is related to",
    inverseLabel: "is related to",
  },
  blocking: {
    label: "blocks",
    inverseLabel: "is blocked by",
  },
  parent: {
    label: "is parent of",
    inverseLabel: "is child of",
  },
} as const

type RelationType = keyof typeof RELATION_TYPES

interface AddRelationModalProps {
  noteId: string
  onRelationAdded?: () => void
}

function AddRelationModal({ noteId, onRelationAdded }: AddRelationModalProps) {
  const modal = useModal()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedRelationType, setSelectedRelationType] = useState<RelationType>("related")
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)

  const currentNote = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId } },
  })

  const paginatedNoteQuery = $api.useInfiniteQuery("get", "/notes", notesParams(searchTerm), {
    placeholderData: (prev: any) => prev,
    pageParamName: "page",
    initialPageParam: 1,
    getNextPageParam: (lastPage: Pagination) => {
      if (!lastPage.next_page_available) return undefined
      return lastPage.page + 1
    },
  })

  const addRelation = $api.useMutation("post", "/notes/{id}/add_relation", {
    onMutate: () => {
      modal.close()
      setSearchTerm("")
      onRelationAdded?.()
    },
  })

  const filteredNotes =
    paginatedNoteQuery.data?.pages?.flatMap((page) => page.notes)?.filter((note) => note.id !== noteId) || []

  return (
    <View style={{ gap: constants.spacing[1] }}>
      <View style={{ gap: constants.spacing[1] }}>
        <KText style={{ fontWeight: constants.fontWeights.bold, fontSize: constants.fontSizes[3] }}>
          {currentNote.data?.title}
        </KText>
        <View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: constants.spacing[2] }}>
            {(Object.keys(RELATION_TYPES) as RelationType[]).map((type) => (
              <KButton
                key={type}
                variant={selectedRelationType === type ? "primary" : "ghost"}
                size="slot"
                onPress={() => setSelectedRelationType(type)}
                disabled={addRelation.isPending}
              >
                <KText>{RELATION_TYPES[type].label}</KText>
              </KButton>
            ))}
          </View>
        </View>

        <View>
          <KInput
            variant="soft"
            placeholder="Search for notes..."
            value={searchTerm}
            onChangeText={setSearchTerm}
            size="compact"
          />
        </View>
      </View>

      <ScrollView style={{ maxHeight: 400 }}>
        <KListSection>
          {filteredNotes.map((note) => (
            <KListItem
              key={note.id}
              onPress={() => {
                setSelectedNoteId((prev) => (prev === note.id ? null : note.id))
              }}
            >
              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: constants.spacing[2] }}>
                <KCheckbox
                  checked={selectedNoteId === note.id}
                  onChange={() => {
                    setSelectedNoteId((prev) => (prev === note.id ? null : note.id))
                  }}
                />
                <KText style={{ fontWeight: constants.fontWeights.bold }}>{note.title}</KText>
              </View>
            </KListItem>
          ))}
          {filteredNotes.length === 0 && searchTerm && (
            <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
              <KText style={{ color: "#6B7280" }}>No notes found</KText>
            </View>
          )}
        </KListSection>
      </ScrollView>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: constants.spacing[2] }}>
        <KButton variant="outline" onPress={modal.close}>
          <KText>Cancel</KText>
        </KButton>
        <KButton
          variant="soft"
          disabled={!selectedNoteId}
          loading={addRelation.isPending}
          onPress={(e) => {
            e.stopPropagation()
            if (!addRelation.isPending) {
              addRelation.mutate({
                params: { path: { id: noteId } },
                body: {
                  related_note_id: selectedNoteId!,
                  relation_type: selectedRelationType,
                },
              })
            }
          }}
        >
          <KText>Create relation</KText>
        </KButton>
      </View>
    </View>
  )
}

function getRelationshipDisplayText(
  relation: NoteRelation,
  currentNoteId: string,
): {
  text: string
  isIncoming: boolean
  otherNoteId: string
  otherNoteTitle: string
} {
  const isIncoming = relation.related_note_id === currentNoteId
  const relationTypeInfo = RELATION_TYPES[relation.relation_type as RelationType]

  if (isIncoming) {
    return {
      text: relationTypeInfo?.inverseLabel || "Related to",
      isIncoming: true,
      otherNoteId: relation.note_id,
      otherNoteTitle: relation.related_note_title,
    }
  } else {
    // This note is the source of the relationship - show as-is
    return {
      text: relationTypeInfo?.label || "Related to",
      isIncoming: false,
      otherNoteId: relation.related_note_id,
      otherNoteTitle: relation.related_note_title,
    }
  }
}

interface NoteRelationshipsProps {
  noteId: string
  relationships?: Note["relationships"]
  onRelationshipChange?: () => void
}

export function NoteRelationships({ noteId, relationships = [], onRelationshipChange }: NoteRelationshipsProps) {
  const theme = useTheme()
  const removeRelation = $api.useMutation("post", "/notes/{id}/remove_relation", {
    onSuccess: () => {
      onRelationshipChange?.()
    },
  })

  const handleRemoveRelation = (relation: NoteRelation) => {
    removeRelation.mutate({
      params: { path: { id: relation.note_id } },
      body: {
        related_note_id: relation.related_note_id,
        relation_type: relation.relation_type,
      },
    })
  }

  return (
    <KListSection title="Relationships">
      {relationships.map((relation) => {
        const { text: relationText, otherNoteTitle, isIncoming } = getRelationshipDisplayText(relation, noteId)

        return (
          <KListItem
            key={relation.id}
            onPress={() => {
              router.push({
                pathname: `/notes/[noteId]`,
                params: { noteId: relation.related_note_id },
              })
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
              <View style={{ flex: 1 }}>
                <KText style={{ fontSize: 16, fontWeight: "500" }}>
                  {relationText}: {otherNoteTitle}
                </KText>
                <KText style={{ fontSize: 14, color: "#6B7280", marginTop: 2 }}>
                  {isIncoming ? `← ${relation.relation_type}` : `→ ${relation.relation_type}`}
                </KText>
              </View>
              <KButton
                variant="ghost"
                size="slot"
                onPress={() => handleRemoveRelation(relation)}
                disabled={removeRelation.isPending}
              >
                <KText>{removeRelation.isPending ? "Removing..." : "Remove"}</KText>
              </KButton>
            </View>
          </KListItem>
        )
      })}

      {relationships.length === 0 && (
        <View style={{ padding: constants.spacing[4], alignItems: "center" }}>
          <KText style={{ color: "#6B7280", textAlign: "center" }}>
            No relationships yet.{"\n"}Add relationships to organize and connect your notes.
          </KText>
        </View>
      )}

      <KListItem>
        <KModal
          title="Add Relationship"
          description="Create a relationship with another note"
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
                <CableIcon />
              </KIcon>
              <KText style={{ color: theme.accentScale[8] }}>Add relationship</KText>
            </View>
          }
        >
          <AddRelationModal noteId={noteId} onRelationAdded={() => onRelationshipChange?.()} />
        </KModal>
      </KListItem>
    </KListSection>
  )
}

const styles = StyleSheet.create({
  relationItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: constants.spacing[2],
    paddingHorizontal: constants.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  relationText: {
    flex: 1,
    fontSize: 16,
  },
  relationTypeText: {
    fontSize: 14,
    color: "#6B7280",
  },
  removeButton: {
    color: "#EF4444",
    fontSize: 14,
    fontWeight: "500",
  },
})
