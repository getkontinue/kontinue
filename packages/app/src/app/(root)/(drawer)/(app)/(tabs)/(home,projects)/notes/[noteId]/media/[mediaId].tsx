import { useCallback, useEffect, useRef } from "react"
import {
  ActivityIndicator,
  Dimensions,
  type DimensionValue,
  type ListRenderItemInfo,
  Platform,
  TouchableOpacity,
  View,
} from "react-native"

import { Zoomable } from "@likashefqet/react-native-image-zoom"
import { Image } from "expo-image"
import { router, useGlobalSearchParams } from "expo-router"
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react-native"
import { FlatList } from "react-native-gesture-handler"

import { $api, baseUrl } from "@/api"
import { KIcon, KText } from "@/components/ui"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { useTheme } from "@/theme"
import { select } from "@/util/display"

const { width, height } = Dimensions.get("window")

export default function MediaFullscreenModal() {
  const { noteId, mediaId } = useGlobalSearchParams<{ noteId: string; mediaId: string }>()
  const scrollInsets = usePlatformScrollInsets()
  const theme = useTheme()
  const flatListRef = useRef<FlatList>(null)

  const noteMedia = $api.useQuery("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })

  const itemWidth = select({
    desktop: width * 0.85,
    mobile: width,
  })

  const images = noteMedia.data?.filter((item) => item.file_type === "image")
  const currentIndex = images?.findIndex((item) => item.id === mediaId) ?? 0
  const showNavButtons = Platform.select({ default: false, web: true })

  const navigateToImage = useCallback(
    (direction: "prev" | "next") => {
      if (!images || images.length <= 1) return

      let newIndex: number
      if (direction === "prev") {
        newIndex = currentIndex > 0 ? currentIndex - 1 : images.length - 1
      } else {
        newIndex = currentIndex < images.length - 1 ? currentIndex + 1 : 0
      }

      const targetImage = images[newIndex]
      flatListRef.current?.scrollToIndex({ index: newIndex, animated: true })
      router.setParams({ noteId, mediaId: targetImage.id })
    },
    [images, currentIndex, noteId],
  )

  useEffect(() => {
    if (Platform.OS !== "web") return

    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault()
          navigateToImage("prev")
          break
        case "ArrowRight":
          event.preventDefault()
          navigateToImage("next")
          break
        case "Escape":
          event.preventDefault()
          router.back()
          break
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [navigateToImage])

  const renderItem = ({ item }: ListRenderItemInfo<NonNullable<typeof images>[number]>) => {
    let url = item.file_url
    if (__DEV__) {
      url = url.replace("http://localhost:3000", baseUrl)
    }

    return (
      <View style={{ flex: 1, width: itemWidth }}>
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
            source={{ uri: url }}
            style={{
              width: "100%",
              height: Platform.select<DimensionValue>({
                web: height * 0.6,
                default: "100%",
              }),
            }}
            contentFit="contain"
            placeholder={item.blurhash ? { blurhash: item.blurhash } : undefined}
          />
        </Zoomable>
      </View>
    )
  }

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
    <View style={{ flex: 1, position: "relative" }}>
      <FlatList
        ref={flatListRef}
        initialScrollIndex={images.findIndex((item) => item.id === mediaId)}
        data={images}
        contentContainerStyle={{
          alignItems: Platform.select({ web: "center", default: "stretch" }),
          paddingTop: Platform.select({ web: 0, default: scrollInsets.top }),
          paddingBottom: Platform.select({ web: 0, default: scrollInsets.bottom }),
        }}
        horizontal
        pagingEnabled
        pinchGestureEnabled
        getItemLayout={(_data, index) => ({
          index,
          length: itemWidth,
          offset: itemWidth * index,
        })}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        onMomentumScrollEnd={(props) => {
          const index = Math.floor(props.nativeEvent.contentOffset.x / itemWidth)
          const currentItem = images[index]
          router.setParams({ noteId, mediaId: currentItem.id })
        }}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
      />

      {showNavButtons && images && images.length > 1 && (
        <>
          <TouchableOpacity
            style={{
              position: "absolute",
              left: 20,
              top: "50%",
              transform: [{ translateY: -25 }],
              backgroundColor: theme.grayScale[11],
              borderRadius: 25,
              width: 50,
              height: 50,
              justifyContent: "center",
              alignItems: "center",
              opacity: 0.8,
            }}
            onPress={() => navigateToImage("prev")}
          >
            <KIcon size="regular" color={theme.grayScale[1]}>
              <ArrowLeftIcon />
            </KIcon>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              position: "absolute",
              right: 20,
              top: "50%",
              transform: [{ translateY: -25 }],
              backgroundColor: theme.grayScale[11],
              borderRadius: 25,
              width: 50,
              height: 50,
              justifyContent: "center",
              alignItems: "center",
              opacity: 0.8,
            }}
            onPress={() => navigateToImage("next")}
          >
            <KIcon size="regular" color={theme.grayScale[1]}>
              <ArrowRightIcon />
            </KIcon>
          </TouchableOpacity>
        </>
      )}
    </View>
  )
}
