import { ScrollView, View } from "react-native"

import { router, Stack } from "expo-router"
import { PlusIcon, SearchIcon } from "lucide-react-native"

import { $api } from "@/api"
import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { NoteNavigationButtons } from "@/components/NoteNavigationButtons"
import { Swatch } from "@/components/Swatch"
import { CreateProjectModal } from "@/components/screens/CreateProjectModal"
import { KButton, KIcon, KLabel, KText } from "@/components/ui"
import { LargeTopHeader } from "@/layouts/LargeTopHeader"
import { constants } from "@/theme"
import type { QueryParams } from "@/util/query"

export const unstable_settings = {
  initialRouteName: "index",
}

export default function HomeLayout() {
  const projectsQuery = $api.useQuery("get", "/projects")

  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={({ route }) => ({
          headerShown: true,
          headerTransparent: true,
          headerBackground: () => <BlurBackgroundView />,
          header: () => (
            <LargeTopHeader
              headerTitle={
                <KText
                  style={{
                    fontSize: 18,
                    fontWeight: "bold",
                  }}
                >
                  Home
                </KText>
              }
              headerRight={
                <View
                  style={{
                    flex: 1,
                    justifyContent: "flex-end",
                    alignItems: "center",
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
              }
              extendedContent={
                <ScrollView
                  style={{ flex: 1 }}
                  horizontal
                  contentContainerStyle={{ flex: 1, paddingHorizontal: 16, gap: constants.spacing[1] }}
                  showsHorizontalScrollIndicator={false}
                >
                  <KLabel
                    size="slot"
                    variant={!(route.params as QueryParams)?.projectId ? "primary" : "outline"}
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
                      variant={(route.params as QueryParams)?.projectId === project.id ? "primary" : "outline"}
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
              }
            />
          ),
        })}
      />
      <Stack.Screen
        name="notes"
        options={{
          headerShown: true,
          headerTransparent: true,
          headerTitle: "",
          headerBackTitle: "Home",
          headerRight: () => <NoteNavigationButtons />,
        }}
      />
    </Stack>
  )
}
