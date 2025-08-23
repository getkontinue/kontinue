import { Alert, Platform, View } from "react-native"

import { Link, router, useGlobalSearchParams, useLocalSearchParams } from "expo-router"
import { ChevronDownIcon, ChevronUpIcon, EllipsisIcon, TrashIcon } from "lucide-react-native"

import { $api } from "@/api"
import { notesOptions } from "@/api/queries"
import { usePaginatedData } from "@/hooks/usePaginatedData"
import { constants, useTheme } from "@/theme"
import { removeItemFromPaginatedList } from "@/util/array"

import { KButton, KIcon, KListItem, KListSection, KModal, KText } from "./ui"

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

  const deleteNoteMutation = $api.useMutation("delete", "/notes/{id}", {
    onMutate: () => {
      $api.setInfiniteQueryData(notesOptions, removeItemFromPaginatedList("notes", "id", noteId))
      router.back()
    },
  })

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
          router.replace(
            { pathname: `/notes/${previousNote?.id}`, params: { projectId } },
            {
              relativeToDirectory: true,
              withAnchor: true,
            },
          )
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
          router.replace(
            { pathname: `/notes/${nextNote?.id}`, params: { projectId } },
            {
              relativeToDirectory: true,
              withAnchor: true,
            },
          )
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
        <KListSection>
          <KListItem
            onPress={() => {
              Alert.alert("Delete note", `Are you sure you want to delete ${note?.title}?`, [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () => {
                    deleteNoteMutation.mutate({
                      params: { path: { id: noteId! } },
                    })
                  },
                },
              ])
            }}
          >
            <View style={KListItem.RowStyle}>
              <KIcon size="slot">
                <TrashIcon />
              </KIcon>
              <KText>Delete</KText>
            </View>
          </KListItem>
        </KListSection>
      </KModal>
    </View>
  )
}
