import { useState } from "react"
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { router } from "expo-router"
import { SearchIcon } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Sortable from "react-native-sortables"

import { $api } from "@/api"
import { NoteItem } from "@/components/NoteItem"
import { KIcon, KInput, KText } from "@/components/ui"
import { type Pagination, usePaginatedData } from "@/hooks/usePaginatedData"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { constants, useTheme } from "@/theme"

export default function SearchScreen() {
  const { t } = useTranslation()
  const theme = useTheme()
  const scrollInsets = usePlatformScrollInsets()
  const safeAreaInsets = useSafeAreaInsets()
  const [searchQuery, setSearchQuery] = useState("")

  const paginatedNoteQuery = $api.useInfiniteQuery(
    "get",
    "/notes",
    {
      params: { query: { page: 1, query: searchQuery } },
    },
    {
      pageParamName: "page",
      initialPageParam: 1,
      getNextPageParam: (lastPage: Pagination) => {
        if (!lastPage.next_page_available) return undefined
        return lastPage.page + 1
      },
    },
  )
  const notes = usePaginatedData(paginatedNoteQuery, "notes")

  const handleNotePress = (noteId: string) => {
    router.push(`/notes/${noteId}`, {
      withAnchor: true,
    })
  }

  const renderNoteItem = ({ item }: { item: (typeof notes)["data"][number] }) => (
    <TouchableOpacity onPress={() => handleNotePress(item.id)}>
      <NoteItem note={item} />
    </TouchableOpacity>
  )

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.container, { paddingTop: scrollInsets.top }]}>
      <View style={styles.searchContainer}>
        <KInput placeholder={t("search.placeholder")} value={searchQuery} onChangeText={setSearchQuery} autoFocus />
      </View>

      <View style={styles.resultsContainer}>
        {searchQuery.length === 0 ? (
          <View style={styles.emptyState}>
            <KIcon>
              <SearchIcon />
            </KIcon>
            <KText style={[styles.emptyStateText, { color: theme.grayScale[10] }]}>
              {t("search.empty-state", "Type to search your notes")}
            </KText>
          </View>
        ) : paginatedNoteQuery.isLoading ? (
          <View style={styles.emptyState}>
            <KText style={[styles.emptyStateText, { color: theme.grayScale[10] }]}>
              {t("generic.loading", "Loading...")}
            </KText>
          </View>
        ) : notes.data.length === 0 ? (
          <View style={styles.emptyState}>
            <KIcon>
              <SearchIcon />
            </KIcon>
            <KText style={[styles.emptyStateText, { color: theme.grayScale[10] }]}>
              {t("search.no-results", "No notes found")}
            </KText>
          </View>
        ) : (
          <Sortable.Grid
            data={notes.data}
            renderItem={renderNoteItem}
            keyExtractor={(item) => item.id}
            sortEnabled={false}
          />
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    padding: constants.spacing[4],
  },
  resultsContainer: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: constants.spacing[4],
  },
  emptyStateText: {
    fontSize: constants.fontSizes[4],
    textAlign: "center",
  },
})
