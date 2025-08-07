import { useCallback, useEffect, useRef, useState } from "react"
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { TopTabsHeight } from "@/layouts/MaterialTopTabs"
import { constants } from "@/theme"
import { select } from "@/util/display"
import { stableStringify } from "@/util/stableStringify"

import { Editor } from "./Editor"
import type { EditorContent, EditorRef, EditorState } from "./shared"
import { Toolbar } from "./Toolbar"

interface RichTextProps {
  content?: Record<string, any>
  text?: string
  onChange?: (state: { json: Record<string, any>; text: string }) => void
}

export function RichText({ content, text, onChange }: RichTextProps) {
  const headerHeight = useHeaderHeight()
  const safeAreaInsets = useSafeAreaInsets()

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

  const handleContentChange = useCallback(
    (newContent: EditorContent) => {
      const newHash = stableStringify(newContent.json)

      if (newHash !== currentHash.current) {
        currentHash.current = newHash

        setEditorContent(newContent)
        onChange?.({
          json: newContent.json,
          text: newContent.text,
        })
      }
    },
    [onChange],
  )

  const handleStateChange = useCallback((newState: EditorState) => {
    setEditorState(newState)
  }, [])

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        // keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 70}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollContainer}
          contentContainerStyle={{
            paddingTop: select({ mobile: headerHeight + TopTabsHeight, desktop: TopTabsHeight }),
            paddingBottom: safeAreaInsets.bottom + constants.spacing[3],
            flex: 1,
          }}
          scrollIndicatorInsets={{
            top: headerHeight + TopTabsHeight,
          }}
        >
          <View style={styles.editor}>
            <Editor
              scrollViewRef={scrollViewRef}
              ref={editorRef}
              editorContent={editorContent}
              editorState={editorState}
              setEditorState={handleStateChange}
              setEditorContent={handleContentChange}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <KeyboardAvoidingView behavior="padding" style={{ position: "static", bottom: 0, left: 0, right: 0 }}>
        <Toolbar
          editorState={editorState}
          onAction={(action) => {
            editorRef.current?.triggerEditorAction(action)
          }}
        />
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingVertical: constants.spacing[1],
    paddingHorizontal: constants.spacing[2],
  },
  editor: {
    flex: 1,
  },
})
