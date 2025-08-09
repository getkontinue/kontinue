import { useState } from "react"
import { FlatList, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { router } from "expo-router"
import { useTranslation } from "react-i18next"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Sortable from "react-native-sortables"

import { $api } from "@/api"
import type { paths } from "@/api/openapi"
import { NoteItem } from "@/components/NoteItem"
import { KIcon, KInput, KText } from "@/components/ui"
import { constants, useTheme } from "@/theme"

type Note = paths["/notes/search"]["post"]["responses"]["200"]["content"]["application/json"][0]

export default function SearchScreen() {
  const { t } = useTranslation()
  const theme = useTheme()
  const headerHeight = useHeaderHeight()
  const safeAreaInsets = useSafeAreaInsets()
  const [searchQuery, setSearchQuery] = useState("")

  const searchNotesQuery = $api.useQuery(
    "post",
    "/notes/search",
    {
      body: { query: searchQuery },
      queryKey: ["searchNotes", searchQuery],
    },
    {
      enabled: searchQuery.length > 0,
    },
  )

  const notes = searchNotesQuery.data || []

  const handleNotePress = (noteId: string) => {
    router.push(`/notes/${noteId}`, {
      withAnchor: true,
    })
  }

  const renderNoteItem = ({ item }: { item: Note }) => (
    <TouchableOpacity onPress={() => handleNotePress(item.id)}>
      <NoteItem note={item} />
    </TouchableOpacity>
  )

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.container, { paddingTop: headerHeight }]}>
      <View style={styles.searchContainer}>
        <KInput placeholder={t("search.placeholder")} value={searchQuery} onChangeText={setSearchQuery} autoFocus />
      </View>

      <View style={styles.resultsContainer}>
        {searchQuery.length === 0 ? (
          <View style={styles.emptyState}>
            <KIcon name="search" />
            <KText style={[styles.emptyStateText, { color: theme.grayScale[10] }]}>
              {t("search.empty-state", "Type to search your notes")}
            </KText>
          </View>
        ) : searchNotesQuery.isLoading ? (
          <View style={styles.emptyState}>
            <KText style={[styles.emptyStateText, { color: theme.grayScale[10] }]}>
              {t("generic.loading", "Loading...")}
            </KText>
          </View>
        ) : notes.length === 0 ? (
          <View style={styles.emptyState}>
            <KIcon name="search" />
            <KText style={[styles.emptyStateText, { color: theme.grayScale[10] }]}>
              {t("search.no-results", "No notes found")}
            </KText>
          </View>
        ) : (
          <Sortable.Grid
            data={notes}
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
