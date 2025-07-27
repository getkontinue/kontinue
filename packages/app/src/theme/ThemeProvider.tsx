import { TextContext } from "./contexts/TextContext"
import { type Theme, ThemeContext } from "./contexts/ThemeContext"
import { generateRadixColors } from "./generateColors"
import { useColorScheme } from "./useColorScheme"

export function ThemeProvider({ accent, children }: { accent: string; children: React.ReactNode }) {
  const colorScheme = useColorScheme()
  const themeColors: Theme = generateRadixColors({
    appearance: colorScheme ?? "light",
    accent: accent,
    gray: "#000000",
    background: colorScheme === "light" ? "#FFFFFF" : "#000000",
  }) as Theme
  themeColors.appearance = colorScheme ?? "light"

  return (
    <ThemeContext.Provider value={themeColors}>
      <TextContext.Provider value={{ style: { color: themeColors.accentContrast } }}>{children}</TextContext.Provider>
    </ThemeContext.Provider>
  )
}
