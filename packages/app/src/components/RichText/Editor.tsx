import { useCallback, useEffect, useImperativeHandle, useRef } from "react"
import { StyleSheet, TouchableWithoutFeedback, useColorScheme } from "react-native"

import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated"
import { WebView } from "react-native-webview"

import type { IncomingMessage, OutgoingMessage } from "./native/main"
import type { EditorAction, EditorContent, EditorState, RichTextEditorProps } from "./shared"

const editorHtml = require("./native/editor-dist/index.html")

export function Editor({ editorContent, setEditorContent, editorState, setEditorState, ref }: RichTextEditorProps) {
  const colorScheme = useColorScheme()

  const opacity = useSharedValue(0)
  const webViewRef = useRef<WebView>(null)

  const sendMessageToWebView = useCallback((message: IncomingMessage) => {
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

  const style = useAnimatedStyle(() => {
    return {
      flex: 1,
      opacity: opacity.value,
    }
  })

  useEffect(() => {
    sendMessageToWebView({
      kind: "style",
      payload: {
        color: colorScheme === "dark" ? "#fff" : "#000",
      },
    })
  }, [colorScheme, sendMessageToWebView])

  return (
    <Animated.View style={style}>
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
          cacheEnabled={true}
          cacheMode="LOAD_CACHE_ONLY"
          androidLayerType="hardware"
          sharedCookiesEnabled={true}
          onLoad={() => {
            opacity.value = withTiming(1, { duration: 100, easing: Easing.cubic })
            sendMessageToWebView({
              kind: "style",
              payload: {
                color: colorScheme === "dark" ? "#fff" : "#000",
              },
            })
          }}
          onMessage={(event) => {
            const webViewMessage = JSON.parse(event.nativeEvent.data) as OutgoingMessage
            if (webViewMessage.kind === "editorStateUpdate") {
              setEditorState(webViewMessage.payload as EditorState)
            } else if (webViewMessage.kind === "editorContentUpdate") {
              setEditorContent(webViewMessage.payload as EditorContent)
            } else if (webViewMessage.kind === "error") {
              console.error("Editor error:", webViewMessage.payload)
            }
          }}
          injectedJavaScriptBeforeContentLoaded={`window.initialContent = ${JSON.stringify(editorContent?.json || {})};`}
          source={editorHtml}
        />
      </TouchableWithoutFeedback>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  webview: {
    flex: 1,
    minHeight: 140,
    backgroundColor: "transparent",
  },
})
