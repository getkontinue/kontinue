import { useEffect, useImperativeHandle, useMemo } from "react"

import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import { StarterKit } from "@tiptap/starter-kit"

import { type EditorAction, getEditorActions, getEditorState, type RichTextEditorProps } from "./shared"

import "./editor.css"

const extensions = [StarterKit]

export function Editor({ editorState, setEditorState, ref }: RichTextEditorProps) {
  const editor = useEditor({
    extensions,
    content: editorState.content,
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
    }
  }, [editorActions])

  if (!editor) {
    return null
  }

  return <EditorContent editor={editor} />
}
