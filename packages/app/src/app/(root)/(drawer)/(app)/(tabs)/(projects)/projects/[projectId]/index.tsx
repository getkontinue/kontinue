import { useState } from "react"
import { StyleSheet, View } from "react-native"

import { useGlobalSearchParams } from "expo-router"

import { $api } from "@/api"
import { notesParams } from "@/api/queries"
import { NoteList } from "@/components/NoteList"
import { KText } from "@/components/ui"
import type { Pagination } from "@/hooks/usePaginatedData"

export default function ProjectHomeScreen() {
  const { projectId } = useGlobalSearchParams<{ projectId: string }>()
  const [searchTerm, setSearchTerm] = useState("")

  const paginatedNoteQuery = $api.useInfiniteQuery("get", "/notes", notesParams(searchTerm, projectId), {
    pageParamName: "page",
    initialPageParam: 1,
    getNextPageParam: (lastPage: Pagination) => {
      if (!lastPage.next_page_available) return undefined
      return lastPage.page + 1
    },
  })

  if (!projectId) {
    return (
      <View style={styles.container}>
        <KText>Project not found</KText>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <NoteList paginatedQuery={paginatedNoteQuery} searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
