import { Platform, ScrollView, StyleSheet, View } from "react-native"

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
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { TopTabsHeight } from "@/layouts/MaterialTopTabs"

import { BlurBackgroundView } from "../BlurBackgroundView"
import { KButton, KIcon } from "../ui"
import type { EditorAction, EditorState } from "./shared"

export const ToolbarHeight = 42

type ToolbarButtonProps = {
  onPress: () => void
  isActive?: boolean
  disabled?: boolean
  children: React.ReactNode
}

function ToolbarButton({ onPress, isActive, disabled, children }: ToolbarButtonProps) {
  return (
    <KButton variant={isActive ? "outline" : "ghost"} size="slot" onPress={onPress} disabled={disabled}>
      {children}
    </KButton>
  )
}

type ToolbarProps = {
  editorState: EditorState
  onAction: (action: EditorAction) => void
}

export function Toolbar({ editorState, onAction }: ToolbarProps) {
  const safeAreaInsets = useSafeAreaInsets()
  const keyboardState = useAnimatedKeyboard()

  return (
    <Animated.View
      style={Platform.select({
        default: useAnimatedStyle(() => ({
          height: ToolbarHeight,
          gap: 4,
          paddingHorizontal: 8,
          bottom:
            keyboardState.state.value === 1 || keyboardState.state.value === 3
              ? (safeAreaInsets.bottom + keyboardState.height.value + 8) / Math.min(1, keyboardState.height.value / 200)
              : keyboardState.state.value === 2
                ? safeAreaInsets.bottom + keyboardState.height.value + 8
                : safeAreaInsets.bottom,
          opacity:
            keyboardState.state.value === 0 || keyboardState.state.value === 3 || keyboardState.state.value === 4
              ? 0
              : 1,
        })),
        web: {
          position: "absolute",
          top: TopTabsHeight,
          height: 42,
          gap: 4,
          paddingHorizontal: 8,
          width: "100%",
        },
      })}
    >
      <BlurBackgroundView />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        contentContainerStyle={{ alignItems: "center", gap: 4 }}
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
}

const styles = StyleSheet.create({
  separator: {
    width: 0.5,
    height: 20,
    backgroundColor: "rgba(128, 128, 128, 0.3)",
  },
})
