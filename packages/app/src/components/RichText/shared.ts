import type { RefObject } from "react"
import type { ScrollView } from "react-native"

import { type Editor, posToDOMRect } from "@tiptap/core"

export function getEditorContent(editor: Editor) {
  return {
    json: editor.getJSON() as Record<string, any>,
    text: editor.getText(),
  }
}

export function getEditorState(editor: Editor) {
  return {
    isSelectionEmpty: !!editor.state.selection.empty,
    cursorPosition: posToDOMRect(editor.view, editor.state.selection.from, editor.state.selection.to).toJSON() as Omit<
      DOMRect,
      "toJSON"
    >,
    editorSize: {
      width: editor.view.dom.clientWidth,
      height: editor.view.dom.clientHeight,
    },
    isBold: editor.isActive("bold") ?? false,
    canBold: editor.can().chain().toggleBold().run() ?? false,
    isItalic: editor.isActive("italic") ?? false,
    canItalic: editor.can().chain().toggleItalic().run() ?? false,
    isStrike: editor.isActive("strike") ?? false,
    canStrike: editor.can().chain().toggleStrike().run() ?? false,
    isUnderline: editor.isActive("underline") ?? false,
    canUnderline: editor.can().chain().toggleUnderline().run() ?? false,
    isCode: editor.isActive("code") ?? false,
    canCode: editor.can().chain().toggleCode().run() ?? false,
    canClearMarks: editor.can().chain().unsetAllMarks().run() ?? false,
    isParagraph: editor.isActive("paragraph") ?? false,
    isHeading1: editor.isActive("heading", { level: 1 }) ?? false,
    isHeading2: editor.isActive("heading", { level: 2 }) ?? false,
    isHeading3: editor.isActive("heading", { level: 3 }) ?? false,
    isHeading4: editor.isActive("heading", { level: 4 }) ?? false,
    isHeading5: editor.isActive("heading", { level: 5 }) ?? false,
    isHeading6: editor.isActive("heading", { level: 6 }) ?? false,
    isBulletList: editor.isActive("bulletList") ?? false,
    isOrderedList: editor.isActive("orderedList") ?? false,
    canSinkListItem: editor.can().chain().sinkListItem("listItem").run() ?? false,
    canLiftListItem: editor.can().chain().liftListItem("listItem").run() ?? false,
    isCodeBlock: editor.isActive("codeBlock") ?? false,
    isBlockquote: editor.isActive("blockquote") ?? false,
    canUndo: editor.can().chain().undo().run() ?? false,
    canRedo: editor.can().chain().redo().run() ?? false,
  }
}

export function getEditorActions(editor: Editor) {
  return {
    liftListItem: () => editor.chain().focus().liftListItem("listItem").run(),
    sinkListItem: () => editor.chain().focus().sinkListItem("listItem").run(),
    toggleBulletList: () => editor.chain().focus().toggleBulletList().run(),
    toggleOrderedList: () => editor.chain().focus().toggleOrderedList().run(),
    toggleBold: () => editor.chain().focus().toggleBold().run(),
    toggleItalic: () => editor.chain().focus().toggleItalic().run(),
    toggleUnderline: () => editor.chain().focus().toggleUnderline().run(),
    toggleStrike: () => editor.chain().focus().toggleStrike().run(),
    clearMarks: () => editor.chain().focus().unsetAllMarks().run(),
    toggleHeading1: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    toggleHeading2: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    toggleHeading3: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    toggleHeading4: () => editor.chain().focus().toggleHeading({ level: 4 }).run(),
    toggleHeading5: () => editor.chain().focus().toggleHeading({ level: 5 }).run(),
    toggleHeading6: () => editor.chain().focus().toggleHeading({ level: 6 }).run(),
    toggleParagraph: () => editor.chain().focus().setParagraph().run(),
    toggleCode: () => editor.chain().focus().toggleCode().run(),
    toggleCodeBlock: () => editor.chain().focus().toggleCodeBlock().run(),
    toggleBlockquote: () => editor.chain().focus().toggleBlockquote().run(),
    toggleHorizontalRule: () => editor.chain().focus().setHorizontalRule().run(),
    undo: () => editor.chain().focus().undo().run(),
    redo: () => editor.chain().focus().redo().run(),
    focus: () => editor.chain().focus().run(),
    blur: () => editor.chain().blur().run(),
  }
}

export type EditorContent = ReturnType<typeof getEditorContent>
export type EditorState = ReturnType<typeof getEditorState>
export type EditorAction = keyof ReturnType<typeof getEditorActions>

export type EditorRef = {
  triggerEditorAction: (action: EditorAction) => void
  setEditorContent: (content: EditorContent) => void
}

export type RichTextEditorProps = {
  editorState: EditorState
  setEditorState: (newState: EditorState) => void
  editorContent: EditorContent
  setEditorContent: (content: EditorContent) => void
  ref: RefObject<EditorRef | null>
  scrollViewRef: RefObject<ScrollView | null>
}
