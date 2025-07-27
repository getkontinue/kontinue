import { useCallback, useImperativeHandle, useRef } from "react"
import { StyleSheet, TouchableWithoutFeedback, View } from "react-native"

import { WebView } from "react-native-webview"

import type { NativeMessage, WebViewMessage } from "./native/main"
import type { EditorAction, EditorState, RichTextEditorProps } from "./shared"

const editorHtml = require("./native/editor-dist/index.html")

export function Editor({ editorState, setEditorState, ref }: RichTextEditorProps) {
  const webViewRef = useRef<WebView>(null)

  const sendMessageToWebView = useCallback((message: NativeMessage) => {
    webViewRef?.current?.postMessage(JSON.stringify(message))
  }, [])

  useImperativeHandle(ref, () => {
    return {
      triggerEditorAction: (action: EditorAction) => {
        sendMessageToWebView({ kind: "action", payload: action })
      },
    }
  }, [sendMessageToWebView])

  return (
    <View style={styles.container}>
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
          onLoad={() => {
            sendMessageToWebView({ kind: "initialContent", payload: editorState.content })
          }}
          onMessage={(event) => {
            const webViewMessage = JSON.parse(event.nativeEvent.data) as WebViewMessage

            if (webViewMessage.kind === "editorStateUpdate") {
              setEditorState(webViewMessage.payload as EditorState)
            }
            if (webViewMessage.kind === "editorInitialised") {
              if (editorState.content) {
                sendMessageToWebView({
                  kind: "initialContent",
                  payload: editorState.content,
                })
              }
            }
          }}
          source={editorHtml}
        />
      </TouchableWithoutFeedback>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    maxHeight: 200,
  },
  webview: {
    flex: 1,
    minHeight: 140,
  },
})
