import { useRef } from "react"
import {
  Dimensions,
  FlatList,
  type NativeScrollEvent,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native"

import { router, useFocusEffect, useGlobalSearchParams } from "expo-router"
import type Animated from "react-native-reanimated"
import { useAnimatedRef } from "react-native-reanimated"
import Sortable, { type SortableGridRenderItemInfo } from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { notesOptions } from "@/api/queries"
import { KInput } from "@/components/ui"
import { usePaginatedData } from "@/hooks/usePaginatedData"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants, useTheme } from "@/theme"
import { arrayMovePaginated } from "@/util/array"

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

export function NoteList({ paginatedQuery, searchTerm, setSearchTerm }: NoteListProps) {
  const { noteId, projectId } = useGlobalSearchParams<{ noteId?: string; projectId?: string }>()
  const scrollInsets = usePlatformScrollInsets()
  const scrollableRef = useAnimatedRef<FlatList>()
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
      <TouchableOpacity
        onPress={() => {
          router.push(
            { pathname: `/notes/[noteId]`, params: { noteId: item.id, projectId } },
            {
              relativeToDirectory: true,
              withAnchor: true,
            },
          )
        }}
      >
        <NoteItem key={item.id} note={item} selected={noteId === item.id} />
      </TouchableOpacity>
    )
  }

  useFocusEffect(() => {
    return () => {
      if (!scrollOffset.current) return
      if (scrollOffset.current < 70) {
        scrollableRef.current?.scrollToOffset({
          offset: 70,
          animated: true,
        })
      }
    }
  })

  return (
    <View style={styles.noteContainer}>
      <FlatList
        onScroll={(event) => {
          scrollOffset.current = event.nativeEvent.contentOffset.y
        }}
        scrollEventThrottle={200}
        ref={scrollableRef}
        ListHeaderComponent={
          <View style={styles.searchContainer}>
            <KInput
              placeholder="Search notes..."
              variant="soft"
              value={searchTerm}
              onChangeText={setSearchTerm}
              style={styles.searchInput}
            />
          </View>
        }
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
        data={notes.data}
        renderItem={renderItem}
        contentOffset={{
          x: 0,
          y: 70,
        }}
        onEndReached={() => {
          if (paginatedQuery.hasNextPage && !paginatedQuery.isFetchingNextPage) {
            paginatedQuery.fetchNextPage()
          }
        }}
      />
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
