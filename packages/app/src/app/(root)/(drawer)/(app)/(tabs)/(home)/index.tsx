import { useCallback } from "react"
import { Platform, StyleSheet, View } from "react-native"

import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs"
import { useHeaderHeight } from "@react-navigation/elements"
import { router, useGlobalSearchParams } from "expo-router"
import Animated, { useAnimatedRef } from "react-native-reanimated"
import Sortable, { type SortableGridRenderItem } from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { NoteItem } from "@/components/NoteItem"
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

  const scrollableRef = useAnimatedRef<Animated.ScrollView>()
  const headerHeight = useHeaderHeight()
  const tabBarHeight = select({
    desktop: () => 0,
    // biome-ignore lint/correctness/useHookAtTopLevel: Will always be used
    mobile: () => useBottomTabBarHeight(),
  })
  const noteQuery = $api.useQuery("get", "/notes")
  const noteOptions = $api.queryOptions("get", "/notes")

  const moveNoteMutation = $api.useMutation("post", "/notes/{id}/move", {
    onMutate: (payload) => {
      const notesOptions = $api.queryOptions("get", "/notes")
      $api.setQueryData(notesOptions, (oldData) =>
        arrayMove(oldData || [], payload.body.from_index, payload.body.to_index),
      )
    },
    onSuccess: (data) => {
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
          <Sortable.Grid
            columns={1}
            data={noteQuery.data || []}
            renderItem={renderItem}
            onDragEnd={(params) => {
              if (params.fromIndex === params.toIndex) return
              moveNoteMutation.mutate({
                params: { path: { id: params.key } },
                body: {
                  to_index: params.toIndex,
                  from_index: params.fromIndex,
                },
              })
            }}
            dropAnimationDuration={250}
            rowGap={1}
            dragActivationDelay={125}
            DropIndicatorComponent={CustomDropIndicator}
            showDropIndicator
            activeItemShadowOpacity={0.2}
            inactiveItemOpacity={1}
            activeItemScale={1}
            enableActiveItemSnap={false}
            dragActivationFailOffset={75}
            scrollableRef={scrollableRef}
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

  noteContainer: {
    flex: 1,
    flexDirection: "column",
  },
})
