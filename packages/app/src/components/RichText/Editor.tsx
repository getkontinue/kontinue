import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react"
import { StyleSheet, TouchableWithoutFeedback } from "react-native"

import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated"
import { WebView } from "react-native-webview"

import { useTheme } from "@/theme"

import type { IncomingMessage, OutgoingMessage } from "./native/main"
import type { EditorAction, EditorContent, EditorState, RichTextEditorProps } from "./shared"

const editorHtml = require("./native/editor-dist/index.html")

export function Editor({ editorContent, setEditorContent, setEditorState, ref, scrollViewRef }: RichTextEditorProps) {
  const theme = useTheme()

  const opacity = useSharedValue(0)
  const webViewRef = useRef<WebView>(null)

  const [firstUpdate, setFirstUpdate] = useState(true)
  const [height, setHeight] = useState<number>(0)

  const sendMessageToWebView = useCallback((message: IncomingMessage) => {
    webViewRef?.current?.postMessage(JSON.stringify(message))
  }, [])

  useImperativeHandle(ref, () => {
    return {
      triggerEditorAction: (action: EditorAction) => {
        sendMessageToWebView({ kind: "action", payload: action })
      },
      setEditorContent: (content: EditorContent) => {
        setFirstUpdate(true)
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
        color: theme.appearance === "dark" ? "#fff" : "#000",
      },
    })
  }, [theme.appearance, sendMessageToWebView])

  return (
    <TouchableWithoutFeedback
      onPress={() => {
        sendMessageToWebView({ kind: "editor", payload: "focus" })
      }}
    >
      <Animated.View style={style}>
        <WebView
          ref={webViewRef}
          style={[styles.webview, { height }]}
          containerStyle={{ height }}
          originWhitelist={["*"]}
          scrollEnabled={false}
          cacheEnabled={true}
          cacheMode="LOAD_CACHE_ONLY"
          androidLayerType="hardware"
          sharedCookiesEnabled={true}
          hideKeyboardAccessoryView
          onLoad={() => {
            opacity.value = withTiming(1, { duration: 100, easing: Easing.cubic })
            sendMessageToWebView({
              kind: "style",
              payload: {
                color: theme.appearance === "dark" ? "#fff" : "#000",
              },
            })
          }}
          onMessage={(event) => {
            const webViewMessage = JSON.parse(event.nativeEvent.data) as OutgoingMessage
            if (webViewMessage.kind === "editorInitialised") {
              setHeight(webViewMessage.bodyHeight)
            } else if (webViewMessage.kind === "editorStateUpdate") {
              setEditorState(webViewMessage.payload as EditorState)
            } else if (webViewMessage.kind === "editorContentUpdate") {
              setHeight(webViewMessage.bodyHeight)
              setEditorContent(webViewMessage.payload.content as EditorContent)
              setEditorState(webViewMessage.payload.state as EditorState)

              if (firstUpdate) {
                setFirstUpdate(false)
                return
              }

              const position = webViewMessage.payload.state.cursorPosition
              if (position.bottom + 200 >= webViewMessage.bodyHeight) {
                setTimeout(() => {
                  scrollViewRef.current?.scrollTo({
                    y: webViewMessage.bodyHeight,
                    animated: true,
                  })
                }, 0)
              }
            } else if (webViewMessage.kind === "error") {
              console.error("Editor error:", webViewMessage.payload)
            }
          }}
          injectedJavaScriptBeforeContentLoaded={`window.initialContent = ${JSON.stringify(editorContent?.json || {})};`}
          source={editorHtml}
        />
      </Animated.View>
    </TouchableWithoutFeedback>
  )
}

const styles = StyleSheet.create({
  webview: {
    backgroundColor: "transparent",
  },
})
