import { Alert, Platform, View } from "react-native"

import { router, useGlobalSearchParams } from "expo-router"
import { ChevronDownIcon, ChevronUpIcon, EllipsisIcon, TrashIcon } from "lucide-react-native"

import { $api } from "@/api"
import { notesOptions } from "@/api/queries"
import { usePaginatedData } from "@/hooks/usePaginatedData"
import { constants, useTheme } from "@/theme"
import { removeItemFromPaginatedList } from "@/util/array"

import { KButton, KIcon, KListItem, KListSection, KModal, KText } from "./ui"
import { useModal } from "./ui/KModal"

function NoteOptionModal({ noteId }: { noteId: string }) {
  const modal = useModal()
  const theme = useTheme()

  return (
    <KListSection>
      <KModal
        variant="center"
        trigger={
          <KListItem>
            <View style={KListItem.RowStyle}>
              <KIcon size="slot" color={theme.destructive}>
                <TrashIcon />
              </KIcon>
              <KText style={{ color: theme.destructive }}>Delete</KText>
            </View>
          </KListItem>
        }
        title="Delete note"
        description="Are you sure you want to delete this note?"
      >
        <DeleteNoteModal
          noteId={noteId}
          onDelete={() => {
            modal.close()
            router.back()
          }}
        />
      </KModal>
    </KListSection>
  )
}

type DeleteNoteModalProps = {
  noteId: string
  onDelete?: () => void
}

function DeleteNoteModal({ noteId, onDelete }: DeleteNoteModalProps) {
  const modal = useModal()
  const theme = useTheme()

  const deleteNoteMutation = $api.useMutation("delete", "/notes/{id}", {
    onMutate: () => {
      $api.setInfiniteQueryData(notesOptions, removeItemFromPaginatedList("notes", "id", noteId))
      modal.close()
      onDelete?.()
    },
  })

  return (
    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: constants.spacing[2] }}>
      <KButton variant="outline" onPress={modal.close}>
        <KText>Cancel</KText>
      </KButton>
      <KButton
        variant="soft"
        style={{ backgroundColor: theme.destructive }}
        onPress={() => {
          deleteNoteMutation.mutate({
            params: { path: { id: noteId! } },
          })
        }}
      >
        Delete
      </KButton>
    </View>
  )
}

export function NoteNavigationButtons() {
  const { noteId, projectId } = useGlobalSearchParams<{ noteId: string; projectId: string }>()

  const queryParams: {
    page: number
    project_id?: string
  } = { page: 1 }
  if (projectId) {
    queryParams.project_id = projectId
  }

  const theme = useTheme()
  const notesQuery = $api.useInfiniteQuery(
    "get",
    "/notes",
    {
      params: { query: queryParams },
    },
    {
      pageParamName: "page",
      initialPageParam: 1,
      getNextPageParam: (lastPage: { next_page_available: boolean; page: number }) => {
        if (!lastPage.next_page_available) return undefined
        return lastPage.page + 1
      },
    },
  )
  const notes = usePaginatedData(notesQuery, "notes")

  if (!notes.data || !noteId) return null

  const currentIndex = notes.data.findIndex((note) => note.id === noteId)
  const note = notes.data[currentIndex]

  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex < notes.data.length - 1

  const previousNote = notes.data?.[currentIndex - 1]
  const nextNote = notes.data?.[currentIndex + 1]

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: constants.spacing[5],
        marginRight: Platform.select({ web: 16, default: 0 }),
      }}
    >
      <KButton
        variant="ghost"
        disabled={!hasPrevious}
        icon
        onPress={() =>
          router.setParams({
            noteId: previousNote?.id,
            projectId,
          })
        }
      >
        <KIcon size="slot" color={!hasPrevious ? theme.accentScaleAlpha[4] : "accent"}>
          <ChevronUpIcon />
        </KIcon>
      </KButton>

      <KButton
        variant="ghost"
        disabled={!hasNext}
        icon
        onPress={() =>
          router.setParams({
            noteId: nextNote?.id,
            projectId,
          })
        }
      >
        <KIcon size="slot" color={!hasNext ? theme.accentScaleAlpha[4] : "accent"}>
          <ChevronDownIcon />
        </KIcon>
      </KButton>
      <KModal
        trigger={
          <KIcon size="slot" color="accent">
            <EllipsisIcon />
          </KIcon>
        }
        title="Note actions"
      >
        <NoteOptionModal noteId={noteId} />
      </KModal>
    </View>
  )
}
