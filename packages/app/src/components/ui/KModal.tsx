import {
  ActivityIndicator,
  Dimensions,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  type ViewProps,
} from "react-native"

import { router, type ScreenProps } from "expo-router"
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated"

import { constants } from "@/theme"

type KModalProps = {
  children?: React.ReactNode
  style?: ViewProps
  loading?: boolean
}

const { width, height } = Dimensions.get("window")
console.log(width)
export function KModal({ children, style, loading }: KModalProps) {
  if (Platform.OS === "web") {
    return (
      <View
        style={{
          flex: 1,
          alignContent: "center",
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        <Pressable
          onPress={() => router.dismiss()}
          style={{ flex: 1, position: "absolute", bottom: 0, left: 0, right: 0, top: 0 }}
        >
          <Animated.View
            entering={FadeIn}
            exiting={FadeOut}
            style={{
              flex: 1,
              backgroundColor: "rgba(0, 0, 0, 0.3)",
            }}
          />
        </Pressable>
        <Animated.View
          entering={SlideInDown}
          exiting={SlideOutDown}
          style={{
            backgroundColor: "white",
            borderRadius: constants.radii[5],
            minWidth: width * 0.5,
            minHeight: height * 0.5,
          }}
        >
          <View style={[styles.container, style]}>
            {loading ? (
              <ActivityIndicator
                size="large"
                style={{ marginTop: constants.spacing[6], marginBottom: constants.spacing[4] }}
              />
            ) : (
              children
            )}
          </View>
        </Animated.View>
      </View>
    )
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={[styles.container, style]}>
        <View style={styles.indicator} />
        {loading ? (
          <ActivityIndicator
            size="large"
            style={{ marginTop: constants.spacing[6], marginBottom: constants.spacing[4] }}
          />
        ) : (
          children
        )}
      </View>
    </SafeAreaView>
  )
}

const WebPresentation: ScreenProps["options"] = {
  presentation: "transparentModal",
  animation: "slide",
  headerShown: false,
  contentStyle: {
    justifyContent: "flex-end",
  },
}

const DefaultPresentation: ScreenProps["options"] = {
  presentation: "modal",
  headerShown: false,
  contentStyle: {
    minHeight: 100,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: constants.radii[5],
  },
}

KModal.Presentation = Platform.select({
  web: WebPresentation,
  default: DefaultPresentation,
})

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: constants.spacing[4],
    paddingTop: constants.spacing[4],
    paddingBottom: constants.spacing[4],
    paddingHorizontal: constants.spacing[4],
    borderRadius: constants.radii[5],
  },
  indicator: {
    width: 50,
    height: 4,
    backgroundColor: "#ccc",
    borderRadius: 2,
    alignSelf: "center",
  },
})
