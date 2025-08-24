import { useAccentColor, useSelectedColorScheme } from "@/storage/appearance"

import { TextContext } from "./contexts/TextContext"
import { type Theme, ThemeContext } from "./contexts/ThemeContext"
import { generateRadixColors } from "./generateColors"
import { useColorScheme } from "./useColorScheme"

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [colorSchemeQuery] = useSelectedColorScheme()
  const selectedColorScheme = colorSchemeQuery.data ?? "system"
  const colorScheme = useColorScheme()
  const resolvedColorScheme = selectedColorScheme === "system" ? colorScheme : selectedColorScheme

  const [accentColorQuery] = useAccentColor()
  const accentColor = accentColorQuery.data ?? "#007AFF"

  const themeColors: Theme = generateRadixColors({
    appearance: resolvedColorScheme ?? "light",
    accent: accentColor,
    gray: "#000000",
    background: resolvedColorScheme === "light" ? "#FFFFFF" : "#000000",
  }) as Theme
  themeColors.appearance = resolvedColorScheme ?? "light"
  themeColors.destructive = "#de4139ff"

  return (
    <ThemeContext.Provider value={themeColors}>
      <TextContext.Provider value={{ style: { color: themeColors.grayScale[11] } }}>{children}</TextContext.Provider>
    </ThemeContext.Provider>
  )
}
