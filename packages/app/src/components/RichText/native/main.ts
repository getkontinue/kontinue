import { Editor } from "@tiptap/core"
import { Underline } from "@tiptap/extension-underline"
import { StarterKit } from "@tiptap/starter-kit"

import {
  type EditorAction,
  type EditorContent,
  type EditorState,
  getEditorActions,
  getEditorContent,
  getEditorState,
} from "../shared"

export type WebViewMessage =
  | {
      kind: "editorStateUpdate"
      payload: EditorState
    }
  | {
      kind: "editorContentUpdate"
      payload: EditorContent
    }
  | { kind: "editorInitialised" }
  | { kind: "error"; payload: string }

export type NativeMessage =
  | { kind: "action"; payload: EditorAction }
  | { kind: "editor"; payload: "focus" | "blur" }
  | { kind: "initialContent"; payload: Record<string, any> }

function sendMessageFromWebView(params: WebViewMessage) {
  ;(window as any).ReactNativeWebView?.postMessage?.(JSON.stringify(params))
}

try {
  const editor = new Editor({
    element: document.getElementById("editor")!,
    extensions: [StarterKit, Underline],
    onCreate: () => {
      sendMessageFromWebView({ kind: "editorInitialised" })
    },
    onSelectionUpdate: ({ editor }) => {
      sendMessageFromWebView({
        kind: "editorStateUpdate",
        payload: getEditorState(editor),
      })
    },
    onUpdate: ({ editor }) => {
      sendMessageFromWebView({
        kind: "editorContentUpdate",
        payload: getEditorContent(editor),
      })
    },
  })

  sendMessageFromWebView({ kind: "editorInitialised" })
  const editorActions = getEditorActions(editor)

  function handleMessageEvent(event: MessageEvent | Event) {
    const message: { data: string } = event as { data: string }
    const nativeMessage: NativeMessage = JSON.parse(message.data)
    if (nativeMessage.kind === "action") {
      const fn = editorActions[nativeMessage.payload]
      fn()
    }
    if (nativeMessage.kind === "initialContent") {
      editor.commands.setContent(nativeMessage.payload)
    }
    if (nativeMessage.kind === "editor") {
      if (nativeMessage.payload === "focus") {
        editor.commands.focus()
      }
      if (nativeMessage.payload === "blur") {
        editor.commands.blur()
      }
    }
  }

  window.addEventListener("message", handleMessageEvent)

  document.addEventListener("message", handleMessageEvent)
} catch (error: any) {
  console.error("Error initializing Tiptap editor:", error)
  sendMessageFromWebView({ kind: "error", payload: error.toString() })
}
