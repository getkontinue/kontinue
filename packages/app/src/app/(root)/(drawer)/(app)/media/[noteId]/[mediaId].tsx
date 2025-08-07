import { ActivityIndicator, Dimensions, type DimensionValue, Platform, View } from "react-native"

import { Zoomable } from "@likashefqet/react-native-image-zoom"
import { useHeaderHeight } from "@react-navigation/elements"
import { Image } from "expo-image"
import { router, useLocalSearchParams } from "expo-router"
import { FlatList } from "react-native-gesture-handler"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import { StaticBottomHeight } from "@/components/StaticBottomBar"
import { KText } from "@/components/ui"

const { width, height } = Dimensions.get("window")

export default function MediaFullscreenModal() {
  const { noteId, mediaId } = useLocalSearchParams<{ noteId: string; mediaId: string }>()
  const headerHeight = useHeaderHeight()
  const safeAreaInsets = useSafeAreaInsets()

  const noteMedia = $api.useQuery("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })

  const images = noteMedia.data?.filter((item) => item.file_type === "image")
  if (noteMedia.isLoading) {
    return (
      <View style={{ padding: 16, flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    )
  }
  if (!images) {
    return (
      <View style={{ padding: 16, flex: 1, justifyContent: "center", alignItems: "center" }}>
        <KText>No images found</KText>
      </View>
    )
  }

  return (
    <FlatList
      initialScrollIndex={images.findIndex((item) => item.id === mediaId)}
      data={images}
      contentContainerStyle={{
        paddingTop: headerHeight,
        paddingBottom: safeAreaInsets.bottom + StaticBottomHeight,
      }}
      horizontal
      pagingEnabled
      pinchGestureEnabled
      getItemLayout={(_data, index) => ({
        index,
        length: width,
        offset: width * index,
      })}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      decelerationRate="fast"
      onMomentumScrollEnd={(props) => {
        const index = Math.floor(props.nativeEvent.contentOffset.x / width)
        const currentItem = images[index]
        router.setParams({ noteId, mediaId: currentItem.id })
      }}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View style={{ flex: 1, width }}>
          <Zoomable
            minScale={0.01}
            maxScale={10}
            doubleTapScale={3}
            isSingleTapEnabled={Platform.OS !== "web"}
            isDoubleTapEnabled={Platform.OS !== "web"}
            isPanEnabled={Platform.OS !== "web"}
            isPinchEnabled={Platform.OS !== "web"}
            style={{ flex: 1 }}
          >
            <Image
              source={{ uri: item?.file_url }}
              style={{
                width: "100%",
                height: Platform.select<DimensionValue>({
                  web: height - headerHeight - safeAreaInsets.bottom - StaticBottomHeight,
                  default: "100%",
                }),
              }}
              contentFit="contain"
              placeholder={item.blurhash ? { blurhash: item.blurhash } : undefined}
            />
          </Zoomable>
        </View>
      )}
    />
  )
}
