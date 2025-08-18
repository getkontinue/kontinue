import { useEffect, useImperativeHandle } from "react"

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

import { useTheme } from "@/theme"

const extensions = [StarterKit]

export function Editor({ editorContent, setEditorContent, editorState, setEditorState, ref }: RichTextEditorProps) {
  const theme = useTheme()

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

  const editorActions = getEditorActions(editor)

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
        display: "flex",
        flex: 1,
        color: theme.appearance === "dark" ? "#fff" : "#000",
      }}
    />
  )
}
