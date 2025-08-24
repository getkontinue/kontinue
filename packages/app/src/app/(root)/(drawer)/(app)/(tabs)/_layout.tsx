import { Platform, TouchableOpacity } from "react-native"

import type { BottomTabBarButtonProps } from "@react-navigation/bottom-tabs"
import { DrawerActions } from "@react-navigation/native"
import { Redirect, router, Tabs, useGlobalSearchParams, useNavigation } from "expo-router"
import { BellIcon, HomeIcon, KanbanSquareIcon, PlusSquareIcon, UserCircleIcon } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { HapticTab } from "@/components/HapticTab"
import { KIcon } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { useTheme } from "@/theme"
import { mapItemIntoPaginatedList } from "@/util/array"
import { select } from "@/util/display"
import { v4 } from "@/util/uuid"

export const unstable_settings = {
  initialRouteName: "(home)",
}

function CreateNoteButton({ children, onPress, href, ...props }: BottomTabBarButtonProps) {
  const newId = v4()
  const { projectId } = useGlobalSearchParams<{ projectId: string }>()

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
        project_id: payload.body.project_id || null,
        end_date: null,
        start_date: null,
      }

      $api.setInfiniteQueryData(notesOptions, mapItemIntoPaginatedList("notes", newNote, "id"))
    },
  })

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
              project_id: projectId || null,
            },
          },
          {
            onSettled: () => {
              router.push(`/notes/${newId}`, {
                relativeToDirectory: true,
              })
            },
          },
        )
      }}
    >
      {children}
    </TouchableOpacity>
  )
}

export default function TabLayout() {
  const theme = useTheme()
  const navigation = useNavigation()
  const safeAreaInsets = useSafeAreaInsets()

  const { me } = useMe()

  if (!me?.current_workspace) {
    return <Redirect href="/first-workspace" />
  }

  return (
    <Tabs
      screenOptions={{
        tabBarLabel: () => null,
        tabBarActiveTintColor: theme.accentScale[6],
        tabBarButton: HapticTab,
        headerStatusBarHeight: 0,
        tabBarBackground: () => <BlurBackgroundView />,
        tabBarStyle: {
          elevation: 0,
          height: select({
            mobile: 56 + safeAreaInsets.bottom,
            desktop: 40 + safeAreaInsets.bottom,
          }),
          paddingBottom: safeAreaInsets.bottom - 8,
          paddingTop: select({
            mobile: 10,
            desktop: 0,
          }),
          backgroundColor: "transparent",
          position: "absolute",
          display: Platform.select({
            web: "none",
            default: "flex",
          }),
        },
        headerTitleAlign: "left",
        headerTitleContainerStyle: {
          paddingTop: safeAreaInsets.top,
        },
        tabBarHideOnKeyboard: true,
        headerShadowVisible: false,
        headerTransparent: true,
        headerBackground: () => <BlurBackgroundView />,
        animation: "shift",
      }}
      safeAreaInsets={{ bottom: 0 }}
    >
      <Tabs.Screen
        name="(home)"
        options={{
          headerShown: false,
          tabBarIcon: () => (
            <KIcon>
              <HomeIcon />
            </KIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="(projects)"
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <KIcon>
              <KanbanSquareIcon />
            </KIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="new-note"
        options={{
          tabBarIcon: ({ color }) => (
            <KIcon>
              <PlusSquareIcon />
            </KIcon>
          ),
          tabBarButton: (props) => <CreateNoteButton {...props} />,
        }}
      />
      <Tabs.Screen
        name="(notifications)"
        options={{
          headerShown: false,
          tabBarIcon: ({ color }) => (
            <KIcon>
              <BellIcon />
            </KIcon>
          ),
        }}
      />

      <Tabs.Screen
        name="user"
        options={{
          tabBarIcon: ({ color }) => (
            <KIcon>
              <UserCircleIcon />
            </KIcon>
          ),
          tabBarButton: ({ children, onPress, href, ...props }) => {
            return (
              // @ts-ignore
              <TouchableOpacity
                {...props}
                onPress={() => {
                  navigation.dispatch(DrawerActions.toggleDrawer())
                }}
              >
                {children}
              </TouchableOpacity>
            )
          },
        }}
      />
    </Tabs>
  )
}
