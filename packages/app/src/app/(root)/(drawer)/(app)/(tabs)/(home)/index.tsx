import { useCallback, useState } from "react"
import { StyleSheet, View } from "react-native"

import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs"
import { useHeaderHeight } from "@react-navigation/elements"
import { router, useGlobalSearchParams } from "expo-router"
import Animated, { useAnimatedRef } from "react-native-reanimated"
import Sortable, { type SortableGridRenderItem } from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { NoteItem } from "@/components/NoteItem"
import { KInput } from "@/components/ui"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants, useTheme } from "@/theme"
import { arrayMove } from "@/util/array"
import { select } from "@/util/display"

function CustomDropIndicator() {
  const theme = useTheme()

  return (
    <View
      style={{
        backgroundColor: theme.accentScale[3],
        width: "100%",
        height: "100%",
      }}
    />
  )
}

export default function HomeScreen() {
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()
  const [searchQuery, setSearchQuery] = useState("")

  const scrollableRef = useAnimatedRef<Animated.ScrollView>()
  const headerHeight = useHeaderHeight()
  const tabBarHeight = select({
    desktop: () => 0,
    // biome-ignore lint/correctness/useHookAtTopLevel: Will always be used
    mobile: () => useBottomTabBarHeight(),
  })
  const noteQuery = $api.useQuery("get", "/notes")
  const noteOptions = $api.queryOptions("get", "/notes")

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

  const displayedNotes = searchQuery.length > 0 ? searchNotesQuery.data || [] : noteQuery.data || []

  const moveNoteMutation = $api.useMutation("post", "/notes/{id}/move", {
    onMutate: (payload) => {
      const notesOptions = $api.queryOptions("get", "/notes")
      $api.setQueryData(notesOptions, (oldData) =>
        arrayMove(oldData || [], payload.body.from_index, payload.body.to_index),
      )
    },
    onSuccess: (_data) => {
      $api.invalidateQueries(noteOptions)
    },
    scope: {
      id: "notes",
    },
  })

  const renderItem = useCallback<SortableGridRenderItem<components["schemas"]["NoteResponse"]>>(
    ({ item }) => {
      return (
        <Sortable.Touchable
          onTap={() => {
            router.push(`/notes/${item.id}`)
          }}
        >
          <NoteItem key={item.id} note={item} selected={noteId === item.id} />
        </Sortable.Touchable>
      )
    },
    [noteId],
  )

  const renderSearchItem = useCallback<SortableGridRenderItem<components["schemas"]["NoteResponse"]>>(
    ({ item }) => {
      return (
        <Sortable.Touchable
          onTap={() => {
            router.push(`/notes/${item.id}`)
          }}
        >
          <NoteItem key={item.id} note={item} selected={noteId === item.id} />
        </Sortable.Touchable>
      )
    },
    [noteId],
  )

  return (
    <View style={styles.container}>
      <View style={styles.noteContainer}>
        <Animated.ScrollView
          ref={scrollableRef}
          contentContainerStyle={{
            paddingTop: select({
              mobile: headerHeight + 0.5,
              desktop: 0.5,
            }),
            paddingBottom: select({
              mobile: tabBarHeight() + constants.spacing[3],
              desktop: constants.spacing[3],
            }),
          }}
          scrollIndicatorInsets={{
            top: headerHeight + constants.spacing[3] - 70,
            right: 2,
            bottom: tabBarHeight() + constants.spacing[3] - TopTabsHeight,
          }}
        >
          <View style={styles.searchContainer}>
            <KInput
              placeholder="Search notes..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchInput}
            />
          </View>
          <Sortable.Grid
            columns={1}
            data={displayedNotes}
            renderItem={searchQuery.length > 0 ? renderSearchItem : renderItem}
            onDragEnd={
              searchQuery.length > 0
                ? undefined
                : (params) => {
                    if (params.fromIndex === params.toIndex) return
                    moveNoteMutation.mutate({
                      params: { path: { id: params.key } },
                      body: {
                        to_index: params.toIndex,
                        from_index: params.fromIndex,
                      },
                    })
                  }
            }
            dropAnimationDuration={250}
            rowGap={1}
            dragActivationDelay={searchQuery.length > 0 ? undefined : 125}
            DropIndicatorComponent={CustomDropIndicator}
            showDropIndicator={searchQuery.length === 0}
            activeItemShadowOpacity={0.2}
            inactiveItemOpacity={1}
            activeItemScale={1}
            enableActiveItemSnap={false}
            dragActivationFailOffset={75}
            scrollableRef={scrollableRef}
            sortEnabled={!searchQuery.length}
          />
        </Animated.ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    padding: constants.spacing[4],
    paddingTop: constants.spacing[3],
  },
  searchInput: {
    marginBottom: 0,
  },
  noteContainer: {
    flex: 1,
    flexDirection: "column",
  },
})
