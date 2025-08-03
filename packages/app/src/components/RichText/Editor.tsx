import { useCallback, useEffect, useImperativeHandle, useRef } from "react"
import { StyleSheet, Text, TouchableWithoutFeedback, View } from "react-native"

import { WebView } from "react-native-webview"

import type { NativeMessage, WebViewMessage } from "./native/main"
import type { EditorAction, EditorContent, EditorState, RichTextEditorProps } from "./shared"

const editorHtml = require("./native/editor-dist/index.html")

export function Editor({ editorContent, setEditorContent, editorState, setEditorState, ref }: RichTextEditorProps) {
  const webViewRef = useRef<WebView>(null)

  const sendMessageToWebView = useCallback((message: NativeMessage) => {
    webViewRef?.current?.postMessage(JSON.stringify(message))
  }, [])

  useImperativeHandle(ref, () => {
    return {
      triggerEditorAction: (action: EditorAction) => {
        sendMessageToWebView({ kind: "action", payload: action })
      },
      setEditorContent: (content: EditorContent) => {
        sendMessageToWebView({ kind: "initialContent", payload: content.json })
      },
    }
  }, [sendMessageToWebView])

  return (
    <>
      <Text>Test</Text>
      <TouchableWithoutFeedback
        onPress={() => {
          sendMessageToWebView({ kind: "editor", payload: "focus" })
        }}
      >
        <WebView
          ref={webViewRef}
          style={styles.webview}
          originWhitelist={["*"]}
          scrollEnabled={false}
          injectedJavaScript=""
          onMessage={(event) => {
            const webViewMessage = JSON.parse(event.nativeEvent.data) as WebViewMessage

            if (webViewMessage.kind === "editorStateUpdate") {
              setEditorState(webViewMessage.payload as EditorState)
            } else if (webViewMessage.kind === "editorContentUpdate") {
              setEditorContent(webViewMessage.payload as EditorContent)
            } else if (webViewMessage.kind === "editorInitialised") {
              if (editorContent.json) {
                sendMessageToWebView({
                  kind: "initialContent",
                  payload: editorContent.json,
                })
              }
            }
          }}
          source={editorHtml}
        />
      </TouchableWithoutFeedback>
    </>
  )
}

const styles = StyleSheet.create({
  webview: {
    flex: 1,
    minHeight: 140,
    backgroundColor: "transparent",
  },
})
