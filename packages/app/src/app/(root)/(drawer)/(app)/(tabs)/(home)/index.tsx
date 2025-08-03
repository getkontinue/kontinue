import { useCallback } from "react"
import { StyleSheet, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import Animated, { useAnimatedRef } from "react-native-reanimated"
import Sortable, { type SortableGridRenderItem } from "react-native-sortables"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { NoteItem } from "@/components/NoteItem"
import { constants, useTheme } from "@/theme"
import { arrayMove } from "@/util/array"
import { select } from "@/util/display"

function CustomDropIndicator() {
  const theme = useTheme()

  return (
    <View
      style={{
        backgroundColor: theme.grayScaleAlpha[3],
        width: "100%",
        height: "100%",
        borderRadius: constants.spacing[1],
      }}
    />
  )
}

export default function HomeScreen() {
  const scrollableRef = useAnimatedRef<Animated.ScrollView>()
  const headerHeight = useHeaderHeight()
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

  const renderItem = useCallback<SortableGridRenderItem<components["schemas"]["NoteResponse"]>>(({ item, index }) => {
    return (
      <>
        {index > 0 ? (
          <View
            style={{
              height: StyleSheet.hairlineWidth,
              backgroundColor: "#E5E5E7",
              marginHorizontal: constants.spacing[2],
            }}
          />
        ) : null}
        <NoteItem key={item.id} note={item} />
      </>
    )
  }, [])

  return (
    <View style={styles.container}>
      <View style={styles.noteContainer}>
        <Animated.ScrollView
          ref={scrollableRef}
          contentContainerStyle={{
            paddingTop: select({
              mobile: headerHeight,
              desktop: 0,
            }),
          }}
          scrollIndicatorInsets={{ top: headerHeight }}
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
            rowGap={constants.spacing[2]}
            dragActivationDelay={125}
            DropIndicatorComponent={CustomDropIndicator}
            showDropIndicator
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
    paddingHorizontal: constants.spacing[4],
  },

  noteContainer: {
    flex: 1,
    flexDirection: "column",
  },
})
