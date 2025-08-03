import { createContext, useEffect, useImperativeHandle, useMemo } from "react"

import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import { StarterKit } from "@tiptap/starter-kit"

import {
  type EditorAction,
  getEditorActions,
  getEditorContent,
  getEditorState,
  type RichTextEditorProps,
} from "./shared"

import "./editor.css"
import { useColorScheme } from "react-native"

const extensions = [StarterKit]

export function Editor({ editorContent, setEditorContent, editorState, setEditorState, ref }: RichTextEditorProps) {
  const colorScheme = useColorScheme()

  const editor = useEditor({
    extensions,
    content: editorContent.json,
    onUpdate: ({ editor }) => {
      setEditorContent(getEditorContent(editor))
    },
  })

  const internalState = useEditorState({
    editor,
    selector: (ctx) => getEditorState(ctx.editor),
  })

  useEffect(() => {
    setEditorState(internalState)
  }, [setEditorState, internalState])

  const editorActions = useMemo(() => getEditorActions(editor), [editor])

  useImperativeHandle(ref, () => {
    return {
      triggerEditorAction: (action: EditorAction) => {
        editorActions[action]?.()
      },
      setEditorContent: (content: RichTextEditorProps["editorContent"]) => {
        if (editor) {
          editor.commands.setContent(content.json)
        }
      },
    }
  }, [editorActions, editor])

  if (!editor) {
    return null
  }

  return (
    <EditorContent
      editor={editor}
      style={{
        flex: 1,
        color: colorScheme === "dark" ? "#fff" : "#000",
      }}
    />
  )
}
