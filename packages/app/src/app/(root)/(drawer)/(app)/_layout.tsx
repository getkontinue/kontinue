import { Dimensions, TouchableOpacity, View } from "react-native"

import { router, Stack, useGlobalSearchParams } from "expo-router"

import { $api } from "@/api"
import { KButton, KIcon, KLabel, KText } from "@/components/ui"
import { useHomeHeaderOptions } from "@/hooks/useHomeHeaderOptions"
import { select } from "@/util/display"

export const unstable_settings = {
  initialRouteName: "(tabs)",
}

type ScreenProps = Parameters<typeof Stack.Screen>[0]["options"]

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

export default function AppLayout() {
  const { noteId } = useGlobalSearchParams<{ noteId?: string }>()

  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId! } },
    enabled: !!noteId,
  })

  const homeHeaderOptions = useHomeHeaderOptions()

  return (
    <Stack initialRouteName="(tabs)">
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="first-workspace" options={{ headerShown: false }} />
      <Stack.Screen
        name="(notes)"
        options={select<ScreenProps>({
          desktop: homeHeaderOptions,
          mobile: {
            headerShown: true,
            headerBackTitle: "Back",
            headerTransparent: false,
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
            headerBackground: () => <View style={{ backgroundColor: "transparent" }} />,
            // headerBackground: () => <BlurBackgroundView />,
            headerRight: () => <NoteNavigationButtons noteId={noteId} />,
          },
        })}
      />
    </Stack>
  )
}
