import { Dimensions, ScrollView, View } from "react-native"

import { router, type Stack, useGlobalSearchParams } from "expo-router"
import { PlusIcon } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import { Swatch } from "@/components/Swatch"
import { CreateProjectModal } from "@/components/screens/CreateProjectModal"
import { KIcon, KLabel, KText } from "@/components/ui"
import { constants } from "@/theme"

const { width } = Dimensions.get("window")

type StackScreenOptions = Parameters<typeof Stack.Screen>[0]["options"]

export function useTabHomeHeaderOptions() {
  const safeAreaInsets = useSafeAreaInsets()

  const { projectId } = useGlobalSearchParams<{ projectId: string }>()
  const projectsQuery = $api.useQuery("get", "/projects")

  return {
    headerStyle: {
      height: 95 + safeAreaInsets.top,
    },
    headerTitle: (props) => {
      return (
        <View style={{ flex: 1, alignItems: "flex-start", marginTop: constants.spacing[2] }}>
          <View style={{ marginTop: constants.spacing[1] }}>
            <KText
              style={{
                fontSize: 20,
                fontWeight: "bold",
              }}
            >
              {props.children}
            </KText>
          </View>
          <View style={{ flex: 1, position: "absolute", top: 43, left: -50, width: width - 30 + 100 }}>
            <ScrollView
              horizontal
              contentContainerStyle={{ paddingHorizontal: 50, gap: constants.spacing[1] }}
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
          </View>
        </View>
      )
    },
  } as StackScreenOptions
}
