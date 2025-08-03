import { useEffect, useMemo } from "react"

import { Redirect } from "expo-router"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { useMe } from "@/hooks/useMe"
import { mapItemIntoList } from "@/util/array"
import { v4 } from "@/util/uuid"

export default function NewNoteScreen() {
  // const newId = useMemo(() => v4(), [])
  // const { me } = useMe()

  // const notesOptions = $api.queryOptions("get", "/notes")

  // const createNoteMutation = $api.useMutation("post", "/notes", {
  //   onMutate: (payload) => {
  //     const newNote: components["schemas"]["NoteResponse"] = {
  //       id: newId,
  //       wid: me?.current_workspace!,
  //       title: "",
  //       note_type: "note",
  //       content: "",
  //       content_json: {},
  //       completed: false,
  //       created_at: new Date().toISOString(),
  //       updated_at: new Date().toISOString(),
  //       priority: "default",
  //       note_order: 0,
  //       end_date: null,
  //       start_date: null,
  //     }

  //     $api.setQueryData(notesOptions, (oldData) => {
  //       return mapItemIntoList(newNote, "id")(oldData)
  //     })
  //   },
  //   scope: {
  //     id: "notes",
  //   },
  // })
  // useEffect(() => {
  //   createNoteMutation.mutate({
  //     body: {
  //       id: newId,
  //       title: "",
  //     },
  //   })
  // }, [newId, createNoteMutation])

  return <Redirect href="/(root)/(drawer)/(app)/(notes)" />
}
