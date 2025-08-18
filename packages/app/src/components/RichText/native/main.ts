import { Editor } from "@tiptap/core"
// import Image from "@tiptap/extension-image"
import { StarterKit } from "@tiptap/starter-kit"

import {
  type EditorAction,
  type EditorContent,
  type EditorState,
  getEditorActions,
  getEditorContent,
  getEditorState,
} from "../shared"

export type OutgoingMessage =
  | {
      kind: "editorStateUpdate"
      payload: EditorState
    }
  | {
      kind: "editorContentUpdate"
      payload: {
        content: EditorContent
        state: EditorState
      }
      bodyHeight: number
    }
  | { kind: "editorInitialised"; bodyHeight: number }
  | { kind: "error"; payload: string }

export type IncomingMessage =
  | { kind: "action"; payload: EditorAction }
  | { kind: "editor"; payload: "focus" | "blur" }
  | { kind: "style"; payload: Record<string, string> }
  | { kind: "initialContent"; payload: Record<string, any> }

function sendMessageFromWebView(params: OutgoingMessage) {
  ;(window as any).ReactNativeWebView?.postMessage?.(JSON.stringify(params))
}

const styleElement = document.getElementById("editor-styles")

function updateStyles(styles: Record<string, string>) {
  if (!styleElement) {
    console.warn("Style element not found")
    return
  }

  const css = Object.entries(styles)
    .map(([key, value]) => `${key}: ${value};`)
    .join("\n")

  styleElement.innerHTML = `body { ${css} }`
}

try {
  const editor = new Editor({
    element: document.getElementById("editor")!,
    extensions: [StarterKit],
    content: (window as any).initialContent || "",
    onCreate: () => {
      sendMessageFromWebView({ kind: "editorInitialised", bodyHeight: document.body.scrollHeight })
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
        payload: {
          content: getEditorContent(editor),
          state: getEditorState(editor),
        },
        bodyHeight: document.body.scrollHeight,
      })
    },
  })

  const editorActions = getEditorActions(editor)

  function handleMessageEvent(event: MessageEvent | Event) {
    const message: { data: string } = event as { data: string }
    const nativeMessage: IncomingMessage = JSON.parse(message.data)
    if (nativeMessage.kind === "action") {
      const fn = editorActions[nativeMessage.payload]
      fn()
    }
    if (nativeMessage.kind === "initialContent") {
      editor.commands.setContent(nativeMessage.payload)
    } else if (nativeMessage.kind === "editor") {
      if (nativeMessage.payload === "focus") {
        editor.commands.focus()
      }
      if (nativeMessage.payload === "blur") {
        editor.commands.blur()
      }
    } else if (nativeMessage.kind === "style") {
      updateStyles(nativeMessage.payload)
    }
  }

  window.addEventListener("message", handleMessageEvent)

  document.addEventListener("message", handleMessageEvent)
} catch (error: any) {
  console.error("Error initializing Tiptap editor:", error)
  sendMessageFromWebView({ kind: "error", payload: error.toString() })
}
