import { View } from "react-native"

import { Stack, useGlobalSearchParams } from "expo-router"
import { PlusIcon } from "lucide-react-native"

import { $api } from "@/api"
import { Swatch } from "@/components/Swatch"
import { CreateProjectModal } from "@/components/screens/CreateProjectModal"
import { KButton, KIcon, KText } from "@/components/ui"
import { useTabHeaderOptions } from "@/hooks/useTabHeaderOptions"
import { constants } from "@/theme"

export default function ProjectsLayout() {
  const { projectId } = useGlobalSearchParams<{ projectId: string }>()
  const tabHeaderOptions = useTabHeaderOptions()

  const project = $api.useQuery("get", `/projects/{id}`, {
    params: { path: { id: projectId } },
  })

  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          ...tabHeaderOptions,
          headerTitleAlign: "left",
          title: "Projects",
          headerRight: () => (
            <View
              style={{
                gap: constants.spacing[1],
              }}
            >
              <CreateProjectModal>
                <KButton variant="ghost" icon>
                  <KIcon size="slot">
                    <PlusIcon />
                  </KIcon>
                </KButton>
              </CreateProjectModal>
            </View>
          ),
        }}
      />
      <Stack.Screen
        name="[projectId]"
        options={{
          headerShown: true,
          headerBackTitle: "Back",
          headerTransparent: true,
          headerTitle: (props) => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[2] }}>
              <Swatch color={project.data?.color!} size={constants.spacing[3]} />
              <KText
                style={{
                  fontSize: 18,
                  fontWeight: "bold",
                }}
              >
                {project.data?.title || "Project"}
              </KText>
            </View>
          ),
        }}
      />
    </Stack>
  )
}
