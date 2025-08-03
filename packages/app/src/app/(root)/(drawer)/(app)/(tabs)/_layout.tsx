import { Dimensions, TouchableOpacity, View } from "react-native"

import { DrawerActions } from "@react-navigation/native"
import { Redirect, router, type ScreenProps, Tabs, useGlobalSearchParams, useNavigation } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { HapticTab } from "@/components/HapticTab"
import { KButton, KIcon, KLabel, KText } from "@/components/ui"
import { useHomeHeaderOptions } from "@/hooks/useHomeHeaderOptions"
import { useMe } from "@/hooks/useMe"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { select } from "@/util/display"
import { v4 } from "@/util/uuid"

export const unstable_settings = {
  initialRouteName: "(home)",
}

export default function TabLayout() {
  const theme = useTheme()
  const navigation = useNavigation()

  const safeAreaInsets = useSafeAreaInsets()
  const notesOptions = $api.queryOptions("get", "/notes")
  const { me } = useMe()

  const { noteId } = useGlobalSearchParams<{ noteId?: string }>()

  const note = $api.useQuery("get", "/notes/{id}", {
    params: { path: { id: noteId! } },
    enabled: !!noteId,
  })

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
    },
    onSuccess: (data) => {
      $api.setQueryData(notesOptions, mapItemIntoList(data, "id"))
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

  const homeHeaderOptions = useHomeHeaderOptions()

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
      }}
      safeAreaInsets={{ bottom: 0 }}
    >
      <Tabs.Screen name="(home)" options={homeHeaderOptions} />
      <Tabs.Screen
        name="new-note"
        options={{
          title: "New Note",
          tabBarIcon: ({ color }) => <KIcon name="plus square" />,
          tabBarButton: ({ children, onPress, onLongPress, delayLongPress, href, ...props }) => {
            const newId = v4()
            return (
              <TouchableOpacity
                {...props}
                onPress={() => {
                  createNoteMutation.mutate(
                    {
                      body: {
                        id: newId,
                        title: "",
                      },
                    },
                    {
                      onSettled: () => {
                        router.push(`/notes/${newId}`)
                      },
                    },
                  )
                }}
              >
                {children}
              </TouchableOpacity>
            )
          },
        }}
      />
      <Tabs.Screen
        name="(projects)/projects"
        options={{
          title: "Projects",
          tabBarIcon: ({ color }) => <KIcon name="box" />,
        }}
      />
    </Tabs>
  )
}
