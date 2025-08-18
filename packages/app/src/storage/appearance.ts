import { Platform } from "react-native"

import AsyncStorage from "@react-native-async-storage/async-storage"
import { useMutation, useQuery } from "@tanstack/react-query"

import { queryClient } from "@/api"

export type ColorScheme = "light" | "dark" | "system"

export interface AppearanceSettings {
  colorScheme: ColorScheme
  accentColor: string
}

const DEFAULT_APPEARANCE: AppearanceSettings = {
  colorScheme: "system",
  accentColor: "#007AFF",
}

export const useAppearanceSettings = () => {
  const appearanceSettings = useQuery({
    queryKey: ["storage", "appearance"],
    queryFn: async (): Promise<AppearanceSettings> => {
      try {
        const stored = await AsyncStorage.getItem("storage.appearance")
        if (stored) {
          return JSON.parse(stored)
        }
      } catch (error) {
        console.error("Failed to load appearance settings:", error)
      }
      return DEFAULT_APPEARANCE
    },
  })

  const updateAppearanceSettings = useMutation({
    mutationFn: async (newSettings: Partial<AppearanceSettings>) => {
      try {
        const current = appearanceSettings.data ?? DEFAULT_APPEARANCE
        const updated = { ...current, ...newSettings }

        queryClient.setQueryData(["storage", "appearance"], updated)
        await AsyncStorage.setItem("storage.appearance", JSON.stringify(updated))

        return updated
      } catch (error) {
        console.error("Failed to save appearance settings:", error)
        throw error
      }
    },
  })

  return [appearanceSettings, updateAppearanceSettings] as const
}

export const useSelectedColorScheme = () => {
  const [appearanceSettings, updateAppearanceSettings] = useAppearanceSettings()

  const colorScheme = useQuery({
    queryKey: ["storage", "appearance", "colorScheme"],
    queryFn: () => appearanceSettings.data?.colorScheme ?? DEFAULT_APPEARANCE.colorScheme,
    enabled: !!appearanceSettings.data,
  })

  const setColorScheme = useMutation({
    mutationFn: async (newColorScheme: ColorScheme) => {
      return updateAppearanceSettings.mutateAsync({ colorScheme: newColorScheme })
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["storage", "appearance", "colorScheme"], data.colorScheme)
      if (Platform.OS === "web") {
        const root = document.documentElement
        root.style.setProperty("color-scheme", data.colorScheme)
      }
    },
  })

  return [colorScheme, setColorScheme] as const
}

export const useAccentColor = () => {
  const [appearanceSettings, updateAppearanceSettings] = useAppearanceSettings()

  const accentColor = useQuery({
    queryKey: ["storage", "appearance", "accentColor"],
    queryFn: () => appearanceSettings.data?.accentColor ?? DEFAULT_APPEARANCE.accentColor,
    enabled: !!appearanceSettings.data,
  })

  const setAccentColor = useMutation({
    mutationFn: async (newAccentColor: string) => {
      return updateAppearanceSettings.mutateAsync({ accentColor: newAccentColor })
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["storage", "appearance", "accentColor"], data.accentColor)
    },
  })

  return [accentColor, setAccentColor] as const
}
