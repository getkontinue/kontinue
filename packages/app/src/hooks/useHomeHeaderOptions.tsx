import { useState } from "react"
import { Dimensions, View } from "react-native"

import type { Stack } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { KButton, KIcon, KInput, KText } from "@/components/ui"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { select } from "@/util/display"
import { v4 } from "@/util/uuid"

import { useMe } from "./useMe"

const { width } = Dimensions.get("window")

type StackScreenOptions = Parameters<typeof Stack.Screen>[0]["options"]

export function useHomeHeaderOptions() {
  const safeAreaInsets = useSafeAreaInsets()
  const { me } = useMe()

  const notesOptions = $api.queryOptions("get", "/notes")

  const [noteInput, setNoteInput] = useState("")
  const createNoteMutation = $api.useMutation("post", "/notes", {
    onMutate: (payload) => {
      const newNote: components["schemas"]["NoteResponse"] = {
        id: payload.body.id || v4(),
        wid: me?.current_workspace!,
        title: payload.body.title,
        content: "",
        content_json: {},
        note_type: "note",
        completed: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        priority: "default",
        note_order: 0,
        end_date: null,
        start_date: null,
      }

      $api.setQueryData(notesOptions, (oldData) => {
        return mapItemIntoList(newNote, "id")(oldData)
      })
      setNoteInput("")
    },
    onSuccess: (data) => {
      $api.setQueryData(notesOptions, mapItemIntoList(data, "id"))
      setNoteInput("")
    },
    scope: {
      id: "notes",
    },
  })

  return {
    headerShown: true,
    headerLeft: () => null,
    title: "Home",
    headerStyle: {
      height: 105 + safeAreaInsets.top,
    },
    headerTransparent: select({
      desktop: false,
      mobile: true,
    }),
    headerRightContainerStyle: {
      alignItems: "flex-start",
      marginTop: constants.spacing[2],
      paddingTop: safeAreaInsets.top,
    },
    headerTitle: (props) => {
      return (
        <View style={{ flex: 1, alignItems: "flex-start", marginTop: constants.spacing[2] }}>
          <View style={{ marginTop: constants.spacing[2] }}>
            <KText
              style={{
                fontSize: 20,
                fontWeight: "bold",
              }}
            >
              {props.children}
            </KText>
          </View>
          <View style={{ flex: 1, width: width - 30, position: "absolute", top: TopTabsHeight }}>
            <KInput
              variant="soft"
              placeholder="What's on your mind?"
              value={noteInput}
              onChangeText={setNoteInput}
              returnKeyType="done"
              onSubmitEditing={() => {
                createNoteMutation.mutate({
                  body: {
                    id: v4(),
                    title: noteInput,
                  },
                })
                setNoteInput("")
              }}
            >
              <KInput.Slot />
              <KButton
                size="slot"
                variant="ghost"
                onPress={() => {
                  createNoteMutation.mutate({
                    body: {
                      id: v4(),
                      title: noteInput,
                    },
                  })
                  setNoteInput("")
                }}
              >
                <KIcon name="plus circle" size="slot" />
              </KButton>
            </KInput>
          </View>
        </View>
      )
    },
    tabBarIcon: () => <KIcon name="home" />,
    headerBackground: () => <BlurBackgroundView />,
  } as StackScreenOptions
}
