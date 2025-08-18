import { Alert, Platform, View } from "react-native"

import { Link, router, Stack, useGlobalSearchParams } from "expo-router"
import { ChevronDownIcon, ChevronUpIcon, CogIcon, EllipsisIcon, TrashIcon } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import { notesOptions } from "@/api/queries"
import { Swatch } from "@/components/Swatch"
import { KButton, KIcon, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { usePaginatedData } from "@/hooks/usePaginatedData"
import { useTabHeaderOptions } from "@/hooks/useTabHeaderOptions"
import { useTabHomeHeaderOptions } from "@/hooks/useTabHomeHeaderOptions"
import { LargeTopHeader } from "@/layouts/LargeTopHeader"
import { constants, useTheme } from "@/theme"
import { removeItemFromPaginatedList } from "@/util/array"

export const unstable_settings = {
  initialRouteName: "(tabs)",
}

type NoteNavigationButtonsProps = {
  noteId: string | undefined
}
function NoteNavigationButtons({ noteId }: NoteNavigationButtonsProps) {
  const theme = useTheme()
  const notesQuery = $api.useInfiniteQuery(
    "get",
    "/notes",
    {
      params: { query: { page: 1 } },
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
    <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[5] }}>
      <Link href={`/notes/${previousNote?.id}`}>
        <KButton variant="ghost" disabled={!hasPrevious} icon>
          <KIcon size="slot" color={!hasPrevious ? theme.accentScaleAlpha[4] : "accent"}>
            <ChevronUpIcon />
          </KIcon>
        </KButton>
      </Link>
      <Link href={`/notes/${nextNote?.id}`}>
        <KButton variant="ghost" disabled={!hasNext} icon>
          <KIcon size="slot" color={!hasNext ? theme.accentScaleAlpha[4] : "accent"}>
            <ChevronDownIcon />
          </KIcon>
        </KButton>
      </Link>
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

export default function AppLayout() {
  const { noteId, projectId } = useGlobalSearchParams<{ noteId: string; projectId: string }>()
  const safeAreaInsets = useSafeAreaInsets()

  const tabHeaderOptions = useTabHeaderOptions()

  const project = $api.useQuery("get", `/projects/{id}`, {
    params: { path: { id: projectId } },
  })

  return (
    <Stack initialRouteName="(tabs)">
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />
      <Stack.Screen
        name="(notes)/notes/[noteId]"
        options={{
          headerShown: true,
          headerBackTitle: "Back",
          headerTransparent: true,
          headerTitle: "",
          headerRight: () => <NoteNavigationButtons noteId={noteId} />,
        }}
      />
      {/* <Stack.Screen
        name="(projects)/projects/[projectId]"
        options={{
          headerShown: true,
          headerBackTitle: "Back",
          headerTransparent: true,
          headerTitle: (props) => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[2] }}>
              <Swatch color={project.data?.color!} size={constants.spacing[3]} />
              <KText
                style={{
                  fontSize: 18,
                  fontWeight: "bold",
                }}
              >
                {project.data?.title || "Project"}
              </KText>
            </View>
          ),
        }}
      /> */}
      <Stack.Screen
        name="search"
        options={{
          ...tabHeaderOptions,
          title: "Search",
        }}
      />
      <Stack.Screen
        name="workspaces"
        options={{
          ...tabHeaderOptions,
          title: "Workspaces",
        }}
      />
      <Stack.Screen
        name="preferences"
        options={Platform.select({
          web: {
            ...tabHeaderOptions,
            title: "Preferences",
          },
          default: {
            ...tabHeaderOptions,
            title: "Preferences",
          },
        })}
      />
    </Stack>
  )
}
