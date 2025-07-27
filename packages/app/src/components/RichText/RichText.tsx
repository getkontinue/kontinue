import { useRef, useState } from "react"
import { StyleSheet, View } from "react-native"

import { Editor } from "./Editor"
import type { EditorRef, EditorState } from "./shared"
import { Toolbar } from "./Toolbar"

export function RichText() {
  const [editorState, setEditorState] = useState<EditorState>({
    content: {},
    text: "",
  } as EditorState)

  const editorRef = useRef<EditorRef>(null)

  return (
    <View style={styles.container}>
      <Toolbar
        editorState={editorState}
        onAction={(action) => {
          editorRef.current?.triggerEditorAction(action)
        }}
      />
      <Editor ref={editorRef} editorState={editorState} setEditorState={setEditorState} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
})
