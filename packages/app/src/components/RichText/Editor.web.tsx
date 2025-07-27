import { useEffect, useImperativeHandle, useMemo } from "react"

import { Underline } from "@tiptap/extension-underline"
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

const extensions = [StarterKit, Underline]

export function Editor({ editorContent, setEditorContent, editorState, setEditorState, ref }: RichTextEditorProps) {
  const editor = useEditor({
    extensions,
    content: editorContent.json,
  })

  const internalContent = useEditorState({
    editor,
    selector: (ctx) => getEditorContent(ctx.editor),
  })
  const internalState = useEditorState({
    editor,
    selector: (ctx) => getEditorState(ctx.editor),
  })

  useEffect(() => {
    setEditorState(internalState)
  }, [setEditorState, internalState])

  useEffect(() => {
    setEditorContent(internalContent)
  }, [setEditorContent, internalContent])

  const editorActions = useMemo(() => getEditorActions(editor), [editor])

  useImperativeHandle(ref, () => {
    return {
      triggerEditorAction: (action: EditorAction) => {
        editorActions[action]?.()
      },
    }
  }, [editorActions])

  if (!editor) {
    return null
  }

  return (
    <EditorContent
      editor={editor}
      style={{
        flex: 1,
        overflow: "auto",
      }}
    />
  )
}
