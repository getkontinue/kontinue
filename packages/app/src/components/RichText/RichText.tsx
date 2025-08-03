import { useCallback, useEffect, useRef, useState } from "react"
import { StyleSheet, View } from "react-native"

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
      <Toolbar
        editorState={editorState}
        onAction={(action) => {
          editorRef.current?.triggerEditorAction(action)
        }}
      />
      <View style={styles.editor}>
        <Editor
          ref={editorRef}
          editorContent={editorContent}
          editorState={editorState}
          setEditorState={handleStateChange}
          setEditorContent={handleContentChange}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  editor: {
    flex: 1,
  },
})
