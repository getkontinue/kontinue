import { Stack } from "expo-router"
import "react-native-reanimated"
import { StrictMode, useEffect } from "react"
import { Platform, SafeAreaView } from "react-native"

import NetInfo, { type NetInfoState } from "@react-native-community/netinfo"
import { onlineManager } from "@tanstack/react-query"
import { GestureHandlerRootView } from "react-native-gesture-handler"

import { queryClient, queryPersister } from "@/api"
import { ThemeProvider } from "@/theme"
import "@/localisation"

import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"

import { MeProvider } from "@/hooks/useMe"

export default function AppLayout() {
  useEffect(() => {
    const updateOnlineStatus = (state: NetInfoState) => {
      const status =
        !!state.isConnected && (globalThis?.navigator?.onLine === undefined || !!globalThis.navigator.onLine)
      onlineManager.setOnline(status)
    }

    const unsub = NetInfo.addEventListener(updateOnlineStatus)

    const interval = setInterval(() => {
      NetInfo.fetch().then(updateOnlineStatus)
    }, 1000)

    return () => {
      unsub()
      clearInterval(interval)
    }
  }, [])

  return (
    <PersistQueryClientProvider
      onSuccess={() => {
        queryClient.resumePausedMutations().then(() => queryClient.invalidateQueries())
      }}
      persistOptions={{ persister: queryPersister, maxAge: Infinity }}
      client={queryClient}
    >
      <MeProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <ThemeProvider accent="#d88d1b">
            <Stack>
              <Stack.Screen name="(root)" options={{ headerShown: false }} />
              <Stack.Screen name="+not-found" />
            </Stack>
          </ThemeProvider>
        </GestureHandlerRootView>
        {Platform.OS === "web" ? <ReactQueryDevtools initialIsOpen={false} /> : null}
      </MeProvider>
    </PersistQueryClientProvider>
  )
}
