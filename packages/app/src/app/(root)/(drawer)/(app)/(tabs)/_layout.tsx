import { Platform, ScrollView, TouchableOpacity, View } from "react-native"

import type { BottomTabNavigationOptions } from "@react-navigation/bottom-tabs"
import { DrawerActions } from "@react-navigation/native"
import { Redirect, router, Tabs, useGlobalSearchParams, useNavigation } from "expo-router"
import {
  BellIcon,
  HomeIcon,
  KanbanSquareIcon,
  PlusIcon,
  PlusSquareIcon,
  SearchIcon,
  UserCircleIcon,
} from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { HapticTab } from "@/components/HapticTab"
import { Swatch } from "@/components/Swatch"
import { CreateProjectModal } from "@/components/screens/CreateProjectModal"
import { KButton, KIcon, KLabel, KText } from "@/components/ui"
import { useMe } from "@/hooks/useMe"
import { useTabHeaderOptions } from "@/hooks/useTabHeaderOptions"
import { LargeTopHeader } from "@/layouts/LargeTopHeader"
import { constants, useTheme } from "@/theme"
import { mapItemIntoPaginatedList } from "@/util/array"
import { getLayout, select } from "@/util/display"
import { v4 } from "@/util/uuid"

export const unstable_settings = {
  initialRouteName: "(home)",
}

export default function TabLayout() {
  const theme = useTheme()
  const navigation = useNavigation()
  const safeAreaInsets = useSafeAreaInsets()

  const layout = getLayout()
  const { me } = useMe()
  const { projectId } = useGlobalSearchParams<{ projectId: string }>()
  const projectsQuery = $api.useQuery("get", "/projects")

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

  const tabHeaderOptions = useTabHeaderOptions()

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
          ...(tabHeaderOptions as BottomTabNavigationOptions),
          headerTitle: (props) => (
            <LargeTopHeader title={props.children}>
              <ScrollView
                horizontal
                contentContainerStyle={{ paddingHorizontal: 16, gap: constants.spacing[1] }}
                showsHorizontalScrollIndicator={false}
              >
                <KLabel
                  size="slot"
                  variant={!projectId ? "primary" : "outline"}
                  onPress={() => {
                    router.setParams({ projectId: undefined })
                  }}
                >
                  <KText>All</KText>
                </KLabel>
                {projectsQuery.data?.map((project) => (
                  <KLabel
                    key={project.id}
                    size="slot"
                    variant={projectId === project.id ? "primary" : "outline"}
                    onPress={() => {
                      router.setParams({ projectId: project.id })
                    }}
                    style={{ gap: constants.spacing[1] }}
                  >
                    <Swatch size={constants.spacing[2]} color={project.color} />
                    <KText key={project.id}>{project.title}</KText>
                  </KLabel>
                ))}
                <CreateProjectModal>
                  <KLabel size="slot" variant="soft">
                    <KIcon size="slot-slot">
                      <PlusIcon />
                    </KIcon>
                    <KLabel.Slot>
                      <KText>New project</KText>
                    </KLabel.Slot>
                  </KLabel>
                </CreateProjectModal>
              </ScrollView>
            </LargeTopHeader>
          ),
          headerStyle: {
            height: 95 + safeAreaInsets.top,
          },
          title: "Home",
          tabBarIcon: () => (
            <KIcon>
              <HomeIcon />
            </KIcon>
          ),
          animation: select({
            desktop: "none",
            mobile: "shift",
          }),
          headerRightContainerStyle: {
            alignItems: "center",
            height: 50 + safeAreaInsets.top,
          },
          headerRight: () => (
            <View
              style={{
                flex: 1,
                height: 50,
                marginTop: safeAreaInsets.top,
                justifyContent: "flex-end",
                alignItems: "center",
                marginRight: constants.spacing[2],
                flexDirection: "row",
                gap: constants.spacing[1],
              }}
            >
              <KButton
                variant="ghost"
                onPress={() => {
                  router.push("/search")
                }}
                icon
              >
                <KIcon size="slot">
                  <SearchIcon />
                </KIcon>
              </KButton>
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="(projects)/projects"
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
                        project_id: projectId || null,
                      },
                    },
                    {
                      onSettled: () => {
                        if (layout === "mobile") {
                          router.push(`/(root)/(drawer)/(app)/(notes)/notes/${newId}`)
                        } else {
                          router.push(`/(root)/(drawer)/(app)/(tabs)/notes/${newId}`)
                        }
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
        name="(notifications)"
        options={{
          ...(tabHeaderOptions as BottomTabNavigationOptions),
          title: "Notifications",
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
          tabBarButton: ({ children, onPress, onLongPress, delayLongPress, href, disabled, ...props }) => {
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

      <Tabs.Screen
        name="notes/[noteId]"
        options={select({
          desktop: {
            ...(tabHeaderOptions as BottomTabNavigationOptions),
            headerTitle: (props: any) => (
              <LargeTopHeader title={props.children}>
                <ScrollView
                  horizontal
                  contentContainerStyle={{ paddingHorizontal: 16, gap: constants.spacing[1] }}
                  showsHorizontalScrollIndicator={false}
                >
                  <KLabel
                    size="slot"
                    variant={!projectId ? "primary" : "outline"}
                    onPress={() => {
                      router.setParams({ projectId: undefined })
                    }}
                  >
                    <KText>All</KText>
                  </KLabel>
                  {projectsQuery.data?.map((project) => (
                    <KLabel
                      key={project.id}
                      size="slot"
                      variant={projectId === project.id ? "primary" : "outline"}
                      onPress={() => {
                        router.setParams({ projectId: project.id })
                      }}
                      style={{ gap: constants.spacing[1] }}
                    >
                      <Swatch size={constants.spacing[2]} color={project.color} />
                      <KText key={project.id}>{project.title}</KText>
                    </KLabel>
                  ))}
                  <CreateProjectModal>
                    <KLabel size="slot" variant="soft">
                      <KIcon size="slot-slot">
                        <PlusIcon />
                      </KIcon>
                      <KLabel.Slot>
                        <KText>New project</KText>
                      </KLabel.Slot>
                    </KLabel>
                  </CreateProjectModal>
                </ScrollView>
              </LargeTopHeader>
            ),
            headerStyle: {
              height: 95 + safeAreaInsets.top,
            },
            title: "Home",
            href: null,
            animation: "none",
          },
          mobile: {
            href: null,
          },
        })}
      />
    </Tabs>
  )
}
