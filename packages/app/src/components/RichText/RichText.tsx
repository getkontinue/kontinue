import { useEffect, useRef, useState } from "react"
import { Dimensions, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native"

import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants } from "@/theme"
import { useKeyboard } from "@/util/keyboard"
import { stableStringify } from "@/util/stableStringify"

import { Editor } from "./Editor"
import type { EditorContent, EditorRef, EditorState } from "./shared"
import { Toolbar, ToolbarHeight } from "./Toolbar"

const { height } = Dimensions.get("window")

interface RichTextProps {
  content?: Record<string, any>
  text?: string
  onChange?: (state: { json: Record<string, any>; text: string }) => void
}

export function RichText({ content, text, onChange }: RichTextProps) {
  const scrollInsets = usePlatformScrollInsets()
  const keyboard = useKeyboard()

  const lastHash = useRef<string>(stableStringify(content || {}))
  const currentHash = useRef<string>(stableStringify(content || {}))

  const [editorContent, setEditorContent] = useState<EditorContent>({
    json: content || {},
    text: text || "",
  })
  const [editorState, setEditorState] = useState<EditorState>({
    cursorPosition: { x: 0, y: 0 },
    editorSize: { width: 0, height: 0 },
    isSelectionEmpty: true,
  } as EditorState)

  const editorRef = useRef<EditorRef>(null)
  const scrollViewRef = useRef<ScrollView>(null)

  useEffect(() => {
    const newHash = stableStringify(content || {})
    if (newHash !== lastHash.current && newHash !== currentHash.current) {
      lastHash.current = newHash
      currentHash.current = newHash

      const newContent = {
        json: content || {},
        text: text || "",
      }

      setEditorContent(newContent)
      editorRef.current?.setEditorContent(newContent)
    }
  }, [content, text])

  const handleContentChange = (newContent: EditorContent) => {
    const newHash = stableStringify(newContent.json)

    if (newHash !== currentHash.current) {
      currentHash.current = newHash

      setEditorContent(newContent)
      onChange?.({
        json: newContent.json,
        text: newContent.text,
      })
    }
  }

  const handleStateChange = (newState: EditorState) => {
    setEditorState(newState)
  }

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView style={{ height }} behavior="padding">
        <ScrollView
          ref={scrollViewRef}
          style={[styles.scrollContainer, Platform.select({ web: { marginTop: scrollInsets.top + TopTabsHeight } })]}
          contentContainerStyle={Platform.select({
            native: {
              minHeight: height,
              paddingTop: scrollInsets.top + TopTabsHeight,
              paddingBottom: keyboard.isVisible ? ToolbarHeight : scrollInsets.bottom,
            },
            web: {
              flex: 1,
            },
          })}
          scrollIndicatorInsets={{
            top: scrollInsets.top + TopTabsHeight,
            bottom: keyboard.isVisible ? ToolbarHeight : scrollInsets.bottom,
          }}
        >
          <Editor
            scrollViewRef={scrollViewRef}
            ref={editorRef}
            editorContent={editorContent}
            editorState={editorState}
            setEditorState={handleStateChange}
            setEditorContent={handleContentChange}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      <Toolbar
        editorState={editorState}
        onAction={(action) => {
          editorRef.current?.triggerEditorAction(action)
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: constants.spacing[2],
  },
})
