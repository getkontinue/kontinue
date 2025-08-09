import { useEffect, useState } from "react"
import { Dimensions, Keyboard, Platform, ScrollView, StyleSheet, View } from "react-native"

import {
  BoldIcon,
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  MessageCircleIcon,
  RedoIcon,
  StrikethroughIcon,
  UnderlineIcon,
  UndoIcon,
} from "lucide-react-native"
// @ts-ignore
import { createPortal } from "react-dom"
import Animated, { useSharedValue, withSpring, withTiming } from "react-native-reanimated"

import { getLayout, select } from "@/util/display"

import { BlurBackgroundView } from "../BlurBackgroundView"
import { KButton, KIcon } from "../ui"
import type { EditorAction, EditorState } from "./shared"

const { width: screenWidth } = Dimensions.get("window")

type ToolbarButtonProps = {
  onPress: () => void
  isActive?: boolean
  disabled?: boolean
  children: React.ReactNode
}

function ToolbarButton({ onPress, isActive, disabled, children }: ToolbarButtonProps) {
  return (
    <KButton variant={isActive ? "ghost" : "ghost"} size="slot" onPress={onPress} disabled={disabled}>
      {children}
    </KButton>
  )
}

type ToolbarProps = {
  editorState: EditorState
  onAction: (action: EditorAction) => void
}

export function Toolbar({ editorState, onAction }: ToolbarProps) {
  const layout = getLayout()

  const toolbarAnimation = useSharedValue(1)

  const positionX = useSharedValue(0)
  const positionY = useSharedValue(0)

  const [keyboardVisible, setKeyboardVisible] = useState(false)

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener("keyboardWillShow", () => {
      setKeyboardVisible(true)
    })
    const keyboardDidHideListener = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardVisible(false)
    })

    return () => {
      keyboardDidShowListener.remove()
      keyboardDidHideListener.remove()
    }
  }, [])

  useEffect(() => {
    toolbarAnimation.value = withSpring(editorState.isSelectionEmpty ? 0 : 1, {
      damping: 15,
      stiffness: 100,
    })
  }, [editorState.isSelectionEmpty, toolbarAnimation])

  useEffect(() => {
    if (layout === "mobile") {
      return
    }

    const maxWidth = screenWidth - 40

    const midCursor = editorState.cursorPosition.left + editorState.cursorPosition.width / 2
    const left = Math.min(Math.max(0, midCursor - 0 / 2), maxWidth - 0)

    positionX.value = withTiming(left, { duration: 100 })
    positionY.value = withTiming(editorState.cursorPosition.y - 60, { duration: 100 })
  }, [editorState.cursorPosition, positionX, positionY, layout])

  if (Platform.OS === "web" && editorState.isSelectionEmpty) {
    return null
  }

  if (Platform.OS !== "web" && !keyboardVisible) {
    return null
  }

  const toolbar = (
    <Animated.View
      style={select({
        mobile: [{ height: 42, gap: 4, paddingHorizontal: 8 }],
        desktop: [
          styles.toolbar,
          Platform.OS === "web"
            ? {
                transform: [{ translateX: "-50%" }, { translateY: positionY }, { scale: toolbarAnimation }],
                left: positionX,
                opacity: toolbarAnimation,
              }
            : null,
        ],
      })}
    >
      <BlurBackgroundView />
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
        >
          <KIcon size="slot">
            <BoldIcon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton
          onPress={() => onAction("toggleItalic")}
          isActive={editorState.isItalic}
          disabled={!editorState.canItalic}
        >
          <KIcon size="slot">
            <ItalicIcon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton
          onPress={() => onAction("toggleUnderline")}
          isActive={editorState.isUnderline}
          disabled={!editorState.canUnderline}
        >
          <KIcon size="slot">
            <UnderlineIcon />
          </KIcon>
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton
          onPress={() => onAction("toggleStrike")}
          isActive={editorState.isStrike}
          disabled={!editorState.canStrike}
        >
          <KIcon size="slot">
            <StrikethroughIcon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton
          onPress={() => onAction("toggleCode")}
          isActive={editorState.isCode}
          disabled={!editorState.canCode}
        >
          <KIcon size="slot">
            <CodeIcon />
          </KIcon>
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("toggleHeading1")} isActive={editorState.isHeading1}>
          <KIcon size="slot">
            <Heading1Icon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("toggleHeading2")} isActive={editorState.isHeading2}>
          <KIcon size="slot">
            <Heading2Icon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("toggleHeading3")} isActive={editorState.isHeading3}>
          <KIcon size="slot">
            <Heading3Icon />
          </KIcon>
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("toggleBulletList")} isActive={editorState.isBulletList}>
          <KIcon size="slot">
            <ListIcon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("toggleOrderedList")} isActive={editorState.isOrderedList}>
          <KIcon size="slot">
            <ListOrderedIcon />
          </KIcon>
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("toggleBlockquote")} isActive={editorState.isBlockquote}>
          <KIcon size="slot">
            <MessageCircleIcon />
          </KIcon>
        </ToolbarButton>

        <View style={styles.separator} />

        <ToolbarButton onPress={() => onAction("undo")} disabled={!editorState.canUndo}>
          <KIcon size="slot">
            <UndoIcon />
          </KIcon>
        </ToolbarButton>

        <ToolbarButton onPress={() => onAction("redo")} disabled={!editorState.canRedo}>
          <KIcon size="slot">
            <RedoIcon />
          </KIcon>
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
    width: 0.5,
    height: 20,
    backgroundColor: "rgba(128, 128, 128, 0.3)",
    marginHorizontal: 4,
  },
})
