import { useState } from "react"
import { Dimensions, View } from "react-native"

import type { BottomTabNavigationOptions } from "@react-navigation/bottom-tabs"
import { DrawerActions } from "@react-navigation/native"
import { router, useNavigation } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { v4 } from "uuid"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { KButton, KIcon, KInput, KText } from "@/components/ui"
import { constants } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { select } from "@/util/display"

import { useMe } from "./useMe"

const { width } = Dimensions.get("window")

export function useHomeHeaderOptions() {
  const navigation = useNavigation()
  const safeAreaInsets = useSafeAreaInsets()
  const { me } = useMe()

  const notesOptions = $api.queryOptions("get", "/notes")

  const signOutMutation = $api.useMutation("post", "/users/signout", {
    onMutate: () => {
      queryClient.removeQueries({
        queryKey: ["get", "/users/me"],
      })
      queryClient.refetchQueries({
        queryKey: ["get", "/users/me"],
      })
      router.replace("/auth")
    },
    onSuccess: () => {},
  })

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
          <View style={{ flex: 1, width: width - 30, position: "absolute", top: 45 }}>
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
    tabBarIcon: ({ color }) => <KIcon name="home" />,
    headerBackground: () => <BlurBackgroundView />,
    headerRight: () => (
      <View style={{ marginRight: constants.spacing[2], flexDirection: "row", gap: constants.spacing[1] }}>
        <KButton
          variant="ghost"
          onPress={() => {
            signOutMutation.mutate({})
          }}
        >
          <KIcon name="search" size="slot" />
        </KButton>
        <KButton variant="ghost">
          <KIcon name="search" size="slot" />
        </KButton>
        <KButton
          variant="ghost"
          onPress={() => {
            navigation.dispatch(DrawerActions.toggleDrawer())
          }}
        >
          <KIcon name="user" size="slot" />
        </KButton>
      </View>
    ),
  } as BottomTabNavigationOptions
}
