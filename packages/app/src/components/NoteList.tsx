import { useCallback, useRef } from "react"
import { Dimensions, FlatList, type NativeScrollEvent, Platform, StyleSheet, View } from "react-native"

import { Link, router, useFocusEffect, useGlobalSearchParams } from "expo-router"
import Animated, { useAnimatedRef } from "react-native-reanimated"
import Sortable, { type SortableGridRenderItem, type SortableGridRenderItemInfo } from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { KInput } from "@/components/ui"
import { usePaginatedData } from "@/hooks/usePaginatedData"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants, useTheme } from "@/theme"
import { arrayMovePaginated } from "@/util/array"
import { getLayout } from "@/util/display"

import { NoteItem } from "./NoteItem"

const { height } = Dimensions.get("window")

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

const isCloseToBottom = ({ layoutMeasurement, contentOffset, contentSize }: NativeScrollEvent) => {
  const paddingToBottom = 20
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom
}

type NoteListProps = {
  paginatedQuery: ReturnType<typeof $api.useInfiniteQuery>
  searchTerm: string
  setSearchTerm: (term: string) => void
  sortable?: boolean
}

export function NoteList({ paginatedQuery, searchTerm, setSearchTerm, sortable }: NoteListProps) {
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()
  const layout = getLayout()
  const scrollInsets = usePlatformScrollInsets()
  const scrollableRef = useAnimatedRef<Animated.ScrollView>()
  const scrollOffset = useRef(0)

  const notes = usePaginatedData(paginatedQuery, "notes")

  const moveNoteMutation = $api.useMutation("post", "/notes/{id}/move", {
    onMutate: (payload) => {
      $api.setInfiniteQueryData(notesOptions, (oldData) =>
        arrayMovePaginated("notes", oldData, payload.body.from_index, payload.body.to_index),
      )
    },
    onSuccess: (_data) => {
      $api.invalidateQueries(notesOptions)
    },
  })

  const renderItem = ({ item }: SortableGridRenderItemInfo<components["schemas"]["NoteResponse"]>) => {
    return (
      <Sortable.Touchable
        onTap={() => {
          if (layout === "mobile") {
            router.push(`/(root)/(drawer)/(app)/(notes)/notes/${item.id}`)
          } else {
            router.push(`/(root)/(drawer)/(app)/(tabs)/notes/${item.id}`)
          }
        }}
      >
        <NoteItem key={item.id} note={item} selected={noteId === item.id} />
      </Sortable.Touchable>
    )
  }

  useFocusEffect(() => {
    return () => {
      if (!scrollOffset.current) return
      if (scrollOffset.current < 60) {
        scrollableRef.current?.scrollTo({
          x: 0,
          y: 60,
          animated: true,
        })
      }
    }
  })

  return (
    <View style={styles.noteContainer}>
      <Animated.ScrollView
        ref={scrollableRef}
        contentContainerStyle={Platform.select({
          native: {
            minHeight: height,
            paddingTop: scrollInsets.top,
            paddingBottom: scrollInsets.bottom + constants.spacing[3],
          },
        })}
        scrollIndicatorInsets={{
          top: scrollInsets.top + constants.spacing[3] - 70,
          right: 2,
          bottom: scrollInsets.bottom + constants.spacing[3] - TopTabsHeight,
        }}
        style={[
          Platform.select({
            web: {
              marginTop: scrollInsets.top,
            },
            default: {
              flex: 1,
            },
          }),
        ]}
        contentOffset={{
          x: 0,
          y: 60,
        }}
        onScroll={({ nativeEvent }) => {
          scrollOffset.current = nativeEvent.contentOffset.y
          if (isCloseToBottom(nativeEvent)) {
            if (paginatedQuery.hasNextPage && !paginatedQuery.isFetchingNextPage) {
              paginatedQuery.fetchNextPage()
            }
          }
        }}
        scrollEventThrottle={400}
      >
        <View style={styles.searchContainer}>
          <KInput
            placeholder="Search notes..."
            variant="soft"
            value={searchTerm}
            onChangeText={setSearchTerm}
            style={styles.searchInput}
          />
        </View>
        <Sortable.Grid
          columns={1}
          data={notes.data}
          renderItem={renderItem}
          onDragEnd={
            searchTerm.length > 0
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
          dragActivationDelay={searchTerm.length > 0 ? undefined : 125}
          DropIndicatorComponent={CustomDropIndicator}
          showDropIndicator={searchTerm.length === 0}
          activeItemShadowOpacity={0.2}
          inactiveItemOpacity={1}
          activeItemScale={1}
          enableActiveItemSnap={false}
          dragActivationFailOffset={75}
          scrollableRef={scrollableRef}
          sortEnabled={sortable && !searchTerm.length}
        />
      </Animated.ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  searchContainer: {
    padding: constants.spacing[4],
  },
  searchInput: {
    marginBottom: 0,
  },
  noteContainer: {
    flex: 1,
    flexDirection: "column",
  },
})
