import { cloneElement, createContext, type ReactNode, useContext, useState } from "react"
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  type TouchableOpacityProps,
  View,
} from "react-native"

import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { constants, useTheme } from "@/theme"
import { select } from "@/util/display"

import { KText } from "./KText"

const KModalContext = createContext<{
  close: () => void
}>({
  close: () => {},
})

type KModalProps = {
  onOpen?: () => void
  onClose?: () => void
  trigger?: ReactNode
  disabled?: boolean
  children: ReactNode
  open?: boolean
  style?: object
  title?: string
  description?: string
  variant?: "bottom" | "center"
}

export function KModal({
  onOpen,
  onClose,
  trigger,
  disabled = false,
  children,
  open,
  style,
  title,
  description,
  variant = "bottom",
}: KModalProps) {
  const theme = useTheme()
  const safeAreaInsets = useSafeAreaInsets()
  const [uncontrolledVisible, setUncontrolledVisible] = useState(false)
  const shouldShowOverlay = open === undefined ? uncontrolledVisible : open

  const [viewFrame, setViewFrame] = useState<{ width: number; height: number }>({ width: 0, height: 0 })
  const yPosition = useSharedValue(0)

  const panGesture = Gesture.Pan()
    .onBegin(() => {})
    .onEnd(() => {
      if (yPosition.value > viewFrame.height / 5) {
        setUncontrolledVisible(false)
        onClose?.()
        setTimeout(() => {
          yPosition.value = 0
        }, 300)
      } else {
        yPosition.value = withTiming(0, { duration: 200 })
      }
    })
    .onUpdate((event) => {
      if (shouldShowOverlay) {
        const sign = Math.sign(event.translationY)
        const absY = Math.abs(event.translationY)
        // Exponent between 0 and 1 (e.g., 0.6) for a "resistance" feel
        const exponent = 0.88
        const curvedY = sign * absY ** exponent
        yPosition.value = curvedY
      }
    })
    .runOnJS(true)

  const panStyle = useAnimatedStyle(() => {
    return {
      flex: 1,
      alignItems: "center",
      transform: [{ translateY: yPosition.value }],
    }
  })

  return (
    <>
      {trigger ? (
        <Pressable
          style={[
            styles.trigger,
            disabled && {
              backgroundColor: theme.grayScaleAlpha[5],
            },
            style,
          ]}
          onPress={() => {
            if (!disabled) {
              setUncontrolledVisible(true)
              onOpen?.()
            }
          }}
          disabled={disabled}
        >
          {/** @ts-ignore */}
          {cloneElement(trigger, {
            onPress: () => {
              if (!disabled) {
                setUncontrolledVisible(true)
                onOpen?.()
              }
            },
          })}
        </Pressable>
      ) : null}
      <Modal
        visible={shouldShowOverlay}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setUncontrolledVisible(false)
          onClose?.()
        }}
      >
        <GestureDetector gesture={panGesture}>
          <View
            style={[
              styles.overlay,
              {
                alignItems: variant === "bottom" ? "flex-end" : "center",
              },
            ]}
          >
            {Platform.OS === "web" ? (
              <Pressable
                style={StyleSheet.absoluteFillObject}
                onPress={() => {
                  setUncontrolledVisible(false)
                  onClose?.()
                }}
              />
            ) : null}
            <KModalContext.Provider
              value={{
                close: () => {
                  setUncontrolledVisible(false)
                  onClose?.()
                },
              }}
            >
              {shouldShowOverlay ? (
                <Animated.View
                  onLayout={(evt) => {
                    setViewFrame(evt.nativeEvent.layout)
                  }}
                  entering={SlideInDown}
                  exiting={SlideOutDown}
                  style={panStyle}
                >
                  <View
                    style={[
                      styles.popupContainer,
                      {
                        width:
                          variant === "bottom"
                            ? Math.min(select({ desktop: width * 0.85, mobile: width }), 600)
                            : Math.min(width * 0.85, 600),
                        backgroundColor: theme.background,
                        paddingBottom: Math.max(safeAreaInsets.bottom, constants.spacing[4]),
                      },
                    ]}
                  >
                    <Pressable style={styles.indicator} />
                    {title || description ? (
                      <View style={styles.titleContainer}>
                        {title ? (
                          <KText style={[styles.titleContainerTitle, { color: theme.grayScale[11] }]}>{title}</KText>
                        ) : null}
                        {description ? (
                          <KText style={[styles.titleContainerDescription, { color: theme.grayScale[10] }]}>
                            {description}
                          </KText>
                        ) : null}
                      </View>
                    ) : null}
                    {children}
                  </View>
                </Animated.View>
              ) : null}
            </KModalContext.Provider>
          </View>
        </GestureDetector>
      </Modal>
    </>
  )
}

export function useModal() {
  const context = useContext(KModalContext)
  if (!context) {
    throw new Error("useModal must be used within KModal")
  }
  return context
}

type KModalCloseProps = {
  children: ReactNode
  onPress?: never
} & TouchableOpacityProps

KModal.CloseButton = ({ children, ...rest }: KModalCloseProps) => {
  const context = useModal()

  return (
    <TouchableOpacity
      {...rest}
      onPress={() => {
        context.close()
      }}
    >
      {children}
    </TouchableOpacity>
  )
}

const { width, height } = Dimensions.get("window")

const styles = StyleSheet.create({
  trigger: {},
  overlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  popupContainer: {
    maxHeight: height * 0.8,
    borderRadius: constants.radii[5],
    padding: constants.spacing[4],
    gap: constants.spacing[4],
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  indicator: {
    width: 50,
    height: 4,
    backgroundColor: "#ccc",
    borderRadius: 2,
    alignSelf: "center",
  },
  titleContainer: {
    gap: constants.spacing[4],
  },
  titleContainerTitle: {
    fontSize: constants.fontSizes[4],
    fontWeight: "600",
    textAlign: "center",
  },
  titleContainerDescription: {
    fontSize: constants.fontSizes[3],
    textAlign: "center",
    lineHeight: 20,
  },
})
