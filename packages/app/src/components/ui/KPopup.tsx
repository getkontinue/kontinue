import { type ReactNode, useState } from "react"
import { Dimensions, Modal, Pressable, StyleSheet } from "react-native"

import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { constants, useTheme } from "@/theme"

type KPopupProps = {
  onOpen?: () => void
  onClose?: () => void
  trigger: ReactNode
  disabled?: boolean
  children: ReactNode
  open?: boolean
}

export function KPopup({ onOpen, onClose, trigger, disabled = false, children, open }: KPopupProps) {
  const theme = useTheme()
  const [uncontrolledVisible, setUncontrolledVisible] = useState(false)
  const shouldShowOverlay = open === undefined ? uncontrolledVisible : open

  const [isDragging, setIsDragging] = useState(false)
  const [viewFrame, setViewFrame] = useState<{ width: number; height: number }>({ width: 0, height: 0 })
  const yPosition = useSharedValue(0)

  const panGesture = Gesture.Pan()
    .onBegin(() => {})
    .onEnd(() => {
      yPosition.value = withTiming(0, { duration: 200 })
      setIsDragging(false)

      if (yPosition.value > viewFrame.height / 4) {
        setUncontrolledVisible(false)
        onClose?.()
      }
    })
    .onUpdate((event) => {
      if (isDragging) {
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
      <Pressable
        style={[
          styles.trigger,
          disabled && {
            backgroundColor: theme.grayScaleAlpha[5],
          },
        ]}
        onPress={() => {
          console.log("KPopup trigger pressed")
          if (!disabled) {
            setUncontrolledVisible(true)
            onOpen?.()
          }
        }}
        disabled={disabled}
      >
        {trigger}
      </Pressable>
      <Modal
        visible={shouldShowOverlay}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setUncontrolledVisible(false)
          onClose?.()
        }}
      >
        <Pressable
          style={styles.overlay}
          onPress={() => {
            setUncontrolledVisible(false)
            onClose?.()
          }}
        >
          {shouldShowOverlay ? (
            <GestureDetector gesture={panGesture}>
              <Animated.View
                onLayout={(evt) => {
                  setViewFrame(evt.nativeEvent.layout)
                }}
                entering={SlideInDown}
                exiting={SlideOutDown}
                style={panStyle}
              >
                <Pressable
                  style={[
                    styles.popupContainer,
                    {
                      backgroundColor: theme.background,
                    },
                  ]}
                  onPress={(e) => e.stopPropagation()}
                >
                  <Pressable
                    style={styles.indicator}
                    onPressIn={() => setIsDragging(true)}
                    onPressOut={() => {}}
                    hitSlop={{ top: 16, bottom: 16, left: 200, right: 200 }}
                  />
                  {children}
                </Pressable>
              </Animated.View>
            </GestureDetector>
          ) : null}
        </Pressable>
      </Modal>
    </>
  )
}

const { width, height } = Dimensions.get("window")

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  overlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    alignItems: "flex-end",
  },
  popupContainer: {
    width: Math.min(width, 400),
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
    paddingBottom: constants.spacing[8],
  },
  indicator: {
    width: 50,
    height: 4,
    backgroundColor: "#ccc",
    borderRadius: 2,
    alignSelf: "center",
  },
})
