import { useState } from "react"
import { Dimensions, Platform, View } from "react-native"

import { DrawerActions } from "@react-navigation/native"
import { Redirect, router, Tabs, useNavigation } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { HapticTab } from "@/components/HapticTab"
import { KButton, KIcon, KInput, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { v4 } from "@/util/uuid"

const { width } = Dimensions.get("screen")

export default function TabLayout() {
  const theme = useTheme()
  const navigation = useNavigation()

  const safeAreaInsets = useSafeAreaInsets()
  const notesOptions = $api.queryOptions("get", "/notes")
  const { me } = useMe()

  const [noteInput, setNoteInput] = useState("")
  const createNoteMutation = $api.useMutation("post", "/notes", {
    onMutate: (payload) => {
      const newNote: components["schemas"]["NoteResponse"] = {
        id: payload.body.id || v4(),
        wid: me?.current_workspace!,
        title: payload.body.title,
        description: "",
        description_json: {},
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

  if (!me?.current_workspace) {
    return <Redirect href="/first-workspace" />
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accentScale[6],
        tabBarButton: HapticTab,
        headerStatusBarHeight: 0,
        tabBarBackground: () => <BlurBackgroundView />,
        tabBarStyle: {
          height: 60 + safeAreaInsets.bottom,
        },
        headerTitleAlign: "left",
        headerTitleContainerStyle: {
          paddingTop: safeAreaInsets.top,
        },
        tabBarHideOnKeyboard: true,
        headerShadowVisible: false,
        headerTransparent: true,
        headerBackground: () => <BlurBackgroundView />,
        headerRightContainerStyle: {
          paddingTop: safeAreaInsets.top,
        },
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
            {/* Hide for web because the drawer (sidebar) is always visible */}
            {Platform.OS !== "web" ? (
              <KButton
                variant="ghost"
                onPress={() => {
                  navigation.dispatch(DrawerActions.toggleDrawer())
                }}
              >
                <KIcon name="user" size="slot" />
              </KButton>
            ) : null}
          </View>
        ),
      }}
      safeAreaInsets={{ bottom: 0 }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerStyle: {
            height: 105 + safeAreaInsets.top,
          },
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
        }}
      />
      <Tabs.Screen
        name="new-note"
        options={{
          title: "New Note",
          tabBarIcon: ({ color }) => <KIcon name="plus square" />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: "Projects",
          tabBarIcon: ({ color }) => <KIcon name="box" />,
        }}
      />
    </Tabs>
  )
}
