import { useCallback, useEffect, useRef, useState } from "react"
import { StyleSheet, View } from "react-native"

import { Editor } from "./Editor"
import type { EditorContent, EditorRef, EditorState } from "./shared"
import { Toolbar } from "./Toolbar"

interface RichTextProps {
  initialContent?: Record<string, any>
  initialText?: string
  onChange?: (state: { json: Record<string, any>; text: string }) => void
}

export function RichText({ initialContent, initialText, onChange }: RichTextProps) {
  const [editorContent, setEditorContent] = useState<EditorContent>({
    json: initialContent || {},
    text: initialText || "",
  })
  const [editorState, setEditorState] = useState<EditorState>({
    cursorPosition: { x: 0, y: 0 },
    editorSize: { width: 0, height: 0 },
    isSelectionEmpty: true,
  } as EditorState)

  const editorRef = useRef<EditorRef>(null)

  const handleContentChange = useCallback(
    (newContent: EditorContent) => {
      if (JSON.stringify(newContent.json) !== JSON.stringify(editorContent.json)) {
        setEditorContent(newContent)
        onChange?.({
          json: newContent.json,
          text: newContent.text,
        })
      }
    },
    [editorContent, onChange],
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
    maxHeight: 200,
  },
})
