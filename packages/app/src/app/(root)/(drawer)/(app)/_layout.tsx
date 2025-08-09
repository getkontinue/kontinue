import { Alert, Platform, StyleSheet, View } from "react-native"

import { router, Stack, useGlobalSearchParams } from "expo-router"
import { EllipsisIcon, TrashIcon } from "lucide-react-native"

import { $api } from "@/api"
import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { KButton, KIcon, KListItem, KListSection, KPopup, KText } from "@/components/ui"
import { useHomeHeaderOptions } from "@/hooks/useHomeHeaderOptions"
import { useRightHeaderOptions } from "@/hooks/useRightHeaderOptions"
import { constants, useTheme } from "@/theme"
import { removeItemFromList } from "@/util/array"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "(tabs)",
}

type NoteNavigationButtonsProps = {
  noteId: string | undefined
}
function NoteNavigationButtons({ noteId }: NoteNavigationButtonsProps) {
  const theme = useTheme()
  const notesQuery = $api.useQuery("get", "/notes")
  const notesOptions = $api.queryOptions("get", "/notes")

  const deleteNoteMutation = $api.useMutation("delete", "/notes/{id}", {
    onMutate: () => {
      $api.setQueryData(notesOptions, (oldData) => {
        if (!oldData) return []
        return removeItemFromList("id", noteId)(oldData)
      })
      router.back()
    },
  })

  if (!notesQuery.data || !noteId) return null

  const currentIndex = notesQuery.data.findIndex((note) => note.id === noteId)
  const note = notesQuery.data[currentIndex]

  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex < notesQuery.data.length - 1

  const goToPrevious = () => {
    if (hasPrevious) {
      const previousNote = notesQuery.data[currentIndex - 1]
      router.push(`/notes/${previousNote.id}`)
    }
  }

  const goToNext = () => {
    if (hasNext) {
      const nextNote = notesQuery.data[currentIndex + 1]
      router.push(`/notes/${nextNote.id}`)
    }
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[3] }}>
      <KButton variant="ghost" onPress={goToPrevious} disabled={!hasPrevious} icon>
        <KIcon name="chevron up" size="slot" color={!hasPrevious ? theme.accentScaleAlpha[4] : "accent"} />
      </KButton>
      <KButton variant="ghost" onPress={goToNext} disabled={!hasNext} icon>
        <KIcon name="chevron down" size="slot" color={!hasNext ? theme.accentScaleAlpha[4] : "accent"} />
      </KButton>
      <KPopup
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
      </KPopup>
    </View>
  )
}

export default function AppLayout() {
  const theme = useTheme()
  const { noteId, mediaId } = useGlobalSearchParams<{ noteId: string; mediaId: string }>()

  const noteMedia = $api.useQuery("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })
  const noteMediaOptions = $api.queryOptions("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })
  const currentMedia = noteMedia.data?.find((item) => item.id === mediaId)
  const deleteMediaMutation = $api.useMutation("delete", "/notes/{id}/media/{media_id}", {
    onMutate: () => {
      $api.setQueryData(noteMediaOptions, (oldData) => {
        if (!oldData) return []
        return removeItemFromList("id", mediaId)(oldData)
      })
      router.back()
    },
  })

  const homeHeaderOptions = useHomeHeaderOptions()
  const rightHeaderOptions = useRightHeaderOptions()

  return (
    <Stack
      initialRouteName="(tabs)"
      screenOptions={{
        contentStyle: {
          backgroundColor: theme.grayScale[1],
        },
        headerBackTitle: "Back",
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="search"
        options={{
          headerShown: true,
          title: "Search",
          headerTransparent: true,
          headerBackground: () => <BlurBackgroundView />,
          // @ts-ignore
          headerStyle: StyleSheet.absoluteFill,
        }}
      />
      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />
      <Stack.Screen
        name="(notes)"
        options={select({
          desktop: {
            ...homeHeaderOptions,
            ...rightHeaderOptions,
          },
          mobile: {
            headerShown: true,
            headerBackTitle: "Back",
            headerTransparent: true,
            headerTitle: "",
            headerRight: () => <NoteNavigationButtons noteId={noteId} />,
          },
        })}
      />
      <Stack.Screen
        name="media/[noteId]"
        options={{
          headerTransparent: true,
          headerBackground: () => <BlurBackgroundView />,
          headerTitle: "",
          headerLeft: () => (
            <View
              style={{
                marginLeft: Platform.select({ web: constants.spacing[4], default: 0 }),
              }}
            >
              <KButton variant="ghost" onPress={() => router.back()} style={{ paddingHorizontal: 0 }}>
                <KText style={{ fontSize: 17, fontWeight: 300 }}>Close</KText>
              </KButton>
            </View>
          ),
          headerRight: () => (
            <View
              style={{
                marginRight: Platform.select({ web: constants.spacing[4], default: 0 }),
              }}
            >
              <KPopup
                trigger={
                  <KIcon size="slot" color="accent">
                    <EllipsisIcon />
                  </KIcon>
                }
              >
                <KListSection title="Media actions">
                  <KListItem
                    onPress={() => {
                      Alert.alert("Delete Media", `Are you sure you want to delete ${currentMedia?.file_name}?`, [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Delete",
                          style: "destructive",
                          onPress: () => {
                            deleteMediaMutation.mutate({
                              params: { path: { id: noteId!, media_id: mediaId! } },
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
                  <KListItem>
                    <KPopup.CloseButton>
                      <View style={KListItem.RowStyle}>
                        <KIcon name="chevron down" size="slot"></KIcon>
                        <KText>Close</KText>
                      </View>
                    </KPopup.CloseButton>
                  </KListItem>
                </KListSection>
              </KPopup>
            </View>
          ),

          contentStyle: {
            backgroundColor: theme.grayScale[1],
          },
          presentation: "modal",
        }}
      />
    </Stack>
  )
}
