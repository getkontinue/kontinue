import { View } from "react-native"

import { Stack } from "expo-router"
import { PlusIcon } from "lucide-react-native"

import { $api } from "@/api"
import { NoteNavigationButtons } from "@/components/NoteNavigationButtons"
import { Swatch } from "@/components/Swatch"
import { CreateProjectModal } from "@/components/screens/CreateProjectModal"
import { KButton, KIcon, KText } from "@/components/ui"
import { useTabHeaderOptions } from "@/hooks/useTabHeaderOptions"
import { constants } from "@/theme"
import type { QueryParams } from "@/util/query"

export const unstable_settings = {
  initialRouteName: "projects/index",
}

type ProjectTitleProps = {
  projectId?: string
}

function ProjectTitle({ projectId }: ProjectTitleProps) {
  const project = $api.useQuery(
    "get",
    `/projects/{id}`,
    {
      params: { path: { id: projectId! } },
    },
    {
      enabled: !!projectId,
    },
  )

  return (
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
  )
}

export default function ProjectsLayout() {
  const tabHeaderOptions = useTabHeaderOptions()

  return (
    <Stack>
      <Stack.Screen
        name="projects/index"
        options={{
          ...tabHeaderOptions,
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
        name="projects/[projectId]"
        options={({ route }) => ({
          headerShown: true,
          headerBackTitle: "Projects",
          headerTransparent: true,
          headerTitle: () => <ProjectTitle projectId={(route.params as QueryParams)?.projectId} />,
        })}
      />
      <Stack.Screen
        name="notes"
        options={{
          headerShown: true,
          headerTransparent: true,
          headerTitle: "",
          headerBackTitle: "Notes",
          headerRight: () => <NoteNavigationButtons />,
        }}
      />
    </Stack>
  )
}
