import { useState } from "react"
import { View } from "react-native"

import { router } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { ColorPicker } from "@/components/ColorPicker"
import { KButton, KInput, KModal, KText } from "@/components/ui"
import { useModal } from "@/components/ui/KModal"
import { useMe } from "@/hooks/useMe"
import { constants } from "@/theme"
import { mapItemIntoList } from "@/util/array"
import { v4 } from "@/util/uuid"

function CreateProjectModalContent() {
  const { me } = useMe()
  const modal = useModal()
  const [newProjectName, setNewProjectName] = useState("")
  const [newProjectColor, setNewProjectColor] = useState("#3B82F6")

  const projectsOptions = $api.queryOptions("get", "/projects")

  const createProjectMutation = $api.useMutation("post", "/projects", {
    onMutate: (payload) => {
      const newProject: components["schemas"]["ProjectResponse"] = {
        id: payload.body.id || v4(),
        color: "#1c9430",
        wid: me?.current_workspace!,
        title: payload.body.title,
        description: "",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      $api.setQueryData(projectsOptions, mapItemIntoList(newProject, "id"))
      modal.close()
      router.push(`/projects/${newProject.id}`)
    },
  })

  return (
    <View style={{ gap: constants.spacing[4] }}>
      <KInput placeholder="Project name" onChangeText={(text) => setNewProjectName(text)} value={newProjectName} />
      <ColorPicker value={newProjectColor} onChange={setNewProjectColor} />
      <KButton
        disabled={!newProjectName}
        onPress={() => {
          createProjectMutation.mutate(
            {
              body: {
                id: v4(),
                title: newProjectName,
                color: newProjectColor,
                description: "",
              },
            },
            {
              onSettled: () => {
                setNewProjectName("")
              },
            },
          )
        }}
      >
        <KText>Create</KText>
      </KButton>
    </View>
  )
}

type CreateProjectModalProps = {
  children: React.ReactNode
}

export function CreateProjectModal({ children }: CreateProjectModalProps) {
  return (
    <KModal trigger={children} title="Create a new project" description="Projects help you organize your notes.">
      <CreateProjectModalContent />
    </KModal>
  )
}
