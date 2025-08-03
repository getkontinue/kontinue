import { TouchableOpacity, View } from "react-native"

import type { BottomTabNavigationOptions } from "@react-navigation/bottom-tabs"
import { DrawerActions } from "@react-navigation/native"
import { Redirect, router, Tabs, useNavigation } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api, queryClient } from "@/api"
import type { components } from "@/api/openapi"
import { BlurBackgroundView } from "@/components/BlurBackgroundView/BlurBackgroundView"
import { HapticTab } from "@/components/HapticTab"
import { KButton, KIcon } from "@/components/ui"
import { useHomeHeaderOptions } from "@/hooks/useHomeHeaderOptions"
import { useMe } from "@/hooks/useMe"
import { useRightHeaderOptions } from "@/hooks/useRightDrawerOptions"
import { constants, useTheme } from "@/theme"
import { mapItemIntoList } from "@/util/array"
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
  const rightHeaderOptions = useRightHeaderOptions()

  if (!me?.current_workspace) {
    return <Redirect href="/first-workspace" />
  }

  return (
    <Tabs
      screenOptions={{
        sceneStyle: {
          backgroundColor: theme.accentScale[2],
        },
        tabBarActiveTintColor: theme.accentScale[6],
        tabBarButton: HapticTab,
        headerStatusBarHeight: 0,
        tabBarBackground: () => <BlurBackgroundView />,
        tabBarStyle: {
          elevation: 0,
          height: 60 + safeAreaInsets.bottom,
          paddingTop: 8,
          backgroundColor: "transparent",
          position: "absolute",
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
        ...rightHeaderOptions,
      }}
      safeAreaInsets={{ bottom: 0 }}
    >
      <Tabs.Screen name="(home)" options={homeHeaderOptions as BottomTabNavigationOptions} />
      <Tabs.Screen
        name="new-note"
        options={{
          title: "New Note",
          tabBarIcon: ({ color }) => <KIcon name="plus square" />,
          tabBarButton: ({ children, onPress, onLongPress, delayLongPress, href, disabled, ...props }) => {
            const newId = v4()
            return (
              // @ts-ignore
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
