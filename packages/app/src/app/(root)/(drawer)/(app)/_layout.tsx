import { TouchableOpacity, View } from "react-native"

import { router, Stack, useGlobalSearchParams } from "expo-router"

import { $api } from "@/api"
import { KButton, KIcon, KLabel, KText } from "@/components/ui"
import { useHomeHeaderOptions } from "@/hooks/useHomeHeaderOptions"
import { useRightHeaderOptions } from "@/hooks/useRightDrawerOptions"
import { useTheme } from "@/theme"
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
        <KIcon name="chevron up" size="slot" color={!hasPrevious ? theme.grayScaleAlpha[5] : undefined} />
      </KButton>
      <KButton variant="ghost" onPress={goToNext} disabled={!hasNext}>
        <KIcon name="chevron down" size="slot" color={!hasNext ? theme.grayScaleAlpha[5] : undefined} />
      </KButton>
    </View>
  )
}

export default function AppLayout() {
  const theme = useTheme()
  const { noteId } = useGlobalSearchParams<{ noteId?: string }>()

  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId! } },
    enabled: !!noteId,
  })

  const homeHeaderOptions = useHomeHeaderOptions()
  const rightHeaderOptions = useRightHeaderOptions()

  return (
    <Stack
      initialRouteName="(tabs)"
      screenOptions={{
        contentStyle: {
          backgroundColor: theme.accentScale[6],
        },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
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
            headerRight: () => <NoteNavigationButtons noteId={noteId} />,
          },
        })}
      />
    </Stack>
  )
}
