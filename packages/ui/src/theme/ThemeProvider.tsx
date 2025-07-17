import { ThemeContext } from "./contexts/ThemeContext"
import { generateRadixColors } from "./generateColors"
import { useColorScheme } from "./useColorScheme"

export const ThemeProvider = ({ accent, children }: { accent: string; children: React.ReactNode }) => {
  const colorScheme = useColorScheme()
  const themeColors = generateRadixColors({
    appearance: colorScheme ?? "light",
    accent: accent,
    gray: "#000000",
    background: colorScheme === "light" ? "#FFFFFF" : "#000000",
  })

  return <ThemeContext.Provider value={themeColors}>{children}</ThemeContext.Provider>
}
