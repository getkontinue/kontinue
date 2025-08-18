import { $api } from "."

export const notesParams = (term?: string, projectId?: string) => ({
  params: {
    query: {
      page: 1,
      ...(term ? { term } : {}),
      ...(projectId ? { project_id: projectId } : {}),
    },
  },
})

export const notesOptions = $api.queryOptions("get", "/notes", notesParams())
