import { useEffect } from "react"
import { Dimensions, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native"

// @ts-ignore
import { createPortal } from "react-dom"
import Animated, { useSharedValue, withSpring, withTiming } from "react-native-reanimated"

import type { EditorAction, EditorState } from "./shared"

const { width: screenWidth } = Dimensions.get("window")

type ToolbarButtonProps = {
  onPress: () => void
  isActive?: boolean
  disabled?: boolean
  children: React.ReactNode
  style?: object
  textStyle?: object
}

function ToolbarButton({ onPress, isActive, disabled, children, style, textStyle }: ToolbarButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[styles.toolbarButton, isActive && styles.activeButton, disabled && styles.disabledButton, style]}
      activeOpacity={0.7}
    >
      <Text
        style={[
          styles.buttonText,
          isActive && styles.activeButtonText,
          disabled && styles.disabledButtonText,
          textStyle,
        ]}
      >
        {children}
      </Text>
    </TouchableOpacity>
  )
}

type ToolbarProps = {
  editorState: EditorState
  onAction: (action: EditorAction) => void
}

export function Toolbar({ editorState, onAction }: ToolbarProps) {
  const toolbarAnimation = useSharedValue(1)

  const positionX = useSharedValue(0)
  const positionY = useSharedValue(0)
  const width = useSharedValue(0)

  useEffect(() => {
    toolbarAnimation.value = withSpring(editorState.isSelectionEmpty ? 0 : 1, {
      damping: 15,
      stiffness: 100,
    })
  }, [editorState.isSelectionEmpty, toolbarAnimation])

  useEffect(() => {
    const maxWidth = screenWidth - 40
    const newWidth = Math.min(Math.max(screenWidth - editorState.cursorPosition.x - 20, screenWidth * 0.5), maxWidth)

    const midCursor = editorState.cursorPosition.left + editorState.cursorPosition.width / 2
    const left = Math.min(Math.max(0, midCursor - newWidth / 2), maxWidth - newWidth)

    width.value = withTiming(newWidth, { duration: 200 })
    positionX.value = withTiming(left, { duration: 200 })
    positionY.value = withTiming(editorState.cursorPosition.y + 40, { duration: 200 })
  }, [editorState.cursorPosition, positionX, positionY, width])

  if (editorState.isSelectionEmpty) {
    return null
  }

  const toolbar = (
    <Animated.View
      style={[
        styles.toolbar,
        {
          maxWidth: width,
          transform: [{ translateX: positionX }, { translateY: positionY }, { scale: toolbarAnimation }],
          opacity: toolbarAnimation,
        },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        contentContainerStyle={{ alignItems: "center" }}
      >
        <ToolbarButton
          onPress={() => onAction("toggleBold")}
          isActive={editorState.isBold}
          disabled={!editorState.canBold}
          textStyle={styles.boldText}
        >
          B
        </ToolbarButton>

        <ToolbarButton
          onPress={() => onAction("toggleItalic")}
          isActive={editorState.isItalic}
          disabled={!editorState.canItalic}
          textStyle={styles.italicText}
        >
          I
        </ToolbarButton>

        <ToolbarButton
          onPress={() => onAction("toggleUnderline")}
          isActive={editorState.isUnderline}
          disabled={!editorState.canUnderline}
          textStyle={styles.underlineText}
        >
          U
        </ToolbarButton>

        {/* <ToolbarButton onPress={() => onAction("link")}>
          <View style={styles.linkIcon}>
            <View style={styles.linkCircle} />
            <View style={styles.linkConnector} />
            <View style={styles.linkCircle} />
          </View>
        </ToolbarButton> */}

        <View style={styles.separator} />

        <ToolbarButton
          onPress={() => onAction("toggleStrike")}
          isActive={editorState.isStrike}
          disabled={!editorState.canStrike}
          textStyle={styles.strikeText}
        >
          S̶
        </ToolbarButton>

        <ToolbarButton
          onPress={() => onAction("toggleCode")}
          isActive={editorState.isCode}
          disabled={!editorState.canCode}
        >
          {"{ }"}
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("toggleHeading1")} isActive={editorState.isHeading1}>
          H1
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("toggleHeading2")} isActive={editorState.isHeading2}>
          H2
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("toggleHeading3")} isActive={editorState.isHeading3}>
          H3
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("toggleBulletList")} isActive={editorState.isBulletList}>
          <Text style={{ fontSize: 20, fontWeight: "bold" }}>•</Text>
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("toggleOrderedList")} isActive={editorState.isOrderedList}>
          <Text style={{ fontSize: 16, fontWeight: "bold" }}>1</Text>
          <Text style={{ fontSize: 12, fontWeight: "bold" }}>2</Text>
          <Text style={{ fontSize: 8, fontWeight: "bold" }}>3</Text>
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("toggleBlockquote")} isActive={editorState.isBlockquote}>
          " "
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("undo")} disabled={!editorState.canUndo}>
          ↶
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("redo")} disabled={!editorState.canRedo}>
          ↷
        </ToolbarButton>
      </ScrollView>
    </Animated.View>
  )

  if (Platform.OS === "web") {
    return createPortal(toolbar, document.body)
  }

  return toolbar
}

const styles = StyleSheet.create({
  toolbar: {
    top: 0,
    left: 0,
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 1000,
  },
  toolbarButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    minWidth: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  activeButton: {
    backgroundColor: "#f0f0f0",
  },
  disabledButton: {
    opacity: 0.3,
  },
  buttonText: {
    fontSize: 16,
    color: "#333",
    fontWeight: "600",
  },
  activeButtonText: {
    color: "#007AFF",
    fontWeight: "600",
  },
  disabledButtonText: {
    color: "#999",
  },
  boldText: {
    fontWeight: "bold",
  },
  italicText: {
    fontStyle: "italic",
  },
  underlineText: {
    textDecorationLine: "underline",
  },
  strikeText: {
    textDecorationLine: "line-through",
  },
  separator: {
    width: 1,
    height: 20,
    backgroundColor: "#e0e0e0",
    marginHorizontal: 4,
  },
  linkIcon: {
    flexDirection: "row",
    alignItems: "center",
  },
  linkCircle: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: "#333",
  },
  linkConnector: {
    width: 8,
    height: 1.5,
    backgroundColor: "#333",
    marginHorizontal: 1,
  },
})
