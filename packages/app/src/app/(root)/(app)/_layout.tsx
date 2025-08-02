import { Platform, TouchableOpacity, View } from "react-native"

import { router, Stack, useGlobalSearchParams } from "expo-router"

import { $api } from "@/api"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { KButton, KIcon, KLabel, KModal, KText } from "@/components/ui"

export const unstable_settings = {
  initialRouteName: "(drawer)",
}

type NoteNavigationButtonsProps = {
  noteId: string | undefined
}
function NoteNavigationButtons({ noteId }: NoteNavigationButtonsProps) {
  const notesQuery = $api.useQuery("get", "/notes")

  if (!notesQuery.data || !noteId) return null

  const currentIndex = notesQuery.data.findIndex((note) => note.id === noteId)
  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex < notesQuery.data.length - 1

  const goToPrevious = () => {
    if (hasPrevious) {
      const previousNote = notesQuery.data[currentIndex - 1]
      router.replace(`/notes/${previousNote.id}`)
    }
  }

  const goToNext = () => {
    if (hasNext) {
      const nextNote = notesQuery.data[currentIndex + 1]
      router.replace(`/notes/${nextNote.id}`)
    }
  }

  return (
    <View style={{ flexDirection: "row" }}>
      <KButton variant="ghost" onPress={goToPrevious} disabled={!hasPrevious}>
        <KIcon name="chevron up" size="slot" color={!hasPrevious ? "#ccc" : "#000"} />
      </KButton>
      <KButton variant="ghost" onPress={goToNext} disabled={!hasNext}>
        <KIcon name="chevron down" size="slot" color={!hasNext ? "#ccc" : "#000"} />
      </KButton>
    </View>
  )
}

type ScreenProps = Parameters<typeof Stack.Screen>[0]["options"]

export default function AppLayout() {
  const { noteId } = useGlobalSearchParams<{ noteId?: string }>()

  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId! } },
    enabled: !!noteId,
  })

  return (
    <Stack initialRouteName="(drawer)">
      <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />
      <Stack.Screen
        name="notes/[noteId]"
        options={Platform.select({
          web: KModal.Presentation,
          default: {
            headerShown: true,
            headerTitle: () =>
              note.data?.completed ? (
                <TouchableOpacity onPress={() => {}}>
                  <KLabel variant="outline" size="slot">
                    <KIcon name="check" size="slot-slot" color="#4a4a4a" />
                    <KLabel.Slot>
                      <KText>Done</KText>
                    </KLabel.Slot>
                  </KLabel>
                </TouchableOpacity>
              ) : (
                <View />
              ),
            headerBackTitle: "Back",
            headerBackground: () => <BlurBackgroundView />,
            headerRight: () => <NoteNavigationButtons noteId={noteId} />,
            animation: "none",
          } as ScreenProps,
        })}
      />
    </Stack>
  )
}
