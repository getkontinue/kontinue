import type React from "react"
import type { ReactElement } from "react"
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native"

import { CheckIcon, type LucideIcon, type LucideProps, MoonIcon, SmartphoneIcon, SunIcon } from "lucide-react-native"

import { ColorPicker } from "@/components/ColorPicker"
import { KIcon, KListItem, KListSection, KText } from "@/components/ui"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { type ColorScheme, useAccentColor, useSelectedColorScheme } from "@/storage/appearance"
import { constants } from "@/theme/constants"
import { useTheme } from "@/theme/useTheme"

type ThemeOptionProps = {
  mode: ColorScheme
  currentMode: ColorScheme
  title: string
  description: string
  icon: ReactElement<LucideIcon>
  handleThemeChange: (mode: ColorScheme) => void
  isUpdating?: boolean
}

function ThemeOption({ mode, currentMode, title, description, icon, handleThemeChange, isUpdating }: ThemeOptionProps) {
  const theme = useTheme()
  return (
    <Pressable
      onPress={() => handleThemeChange(mode)}
      disabled={isUpdating}
      style={[
        styles.themeOption,
        {
          backgroundColor: currentMode === mode ? theme.accentScaleAlpha[2] : "transparent",
          borderColor: currentMode === mode ? theme.accentScale[6] : theme.grayScaleAlpha[4],
        },
      ]}
    >
      <KIcon color={currentMode === mode ? theme.accentScale[9] : theme.grayScale[8]}>{icon}</KIcon>
      <View style={styles.themeOptionContent}>
        <View style={styles.themeOptionHeader}>
          <KText
            style={[
              styles.themeOptionTitle,
              { color: currentMode === mode ? theme.accentScale[9] : theme.grayScale[10] },
            ]}
          >
            {title}
          </KText>
        </View>
        <KText style={[styles.themeOptionDescription, { color: theme.grayScale[8] }]}>{description}</KText>
      </View>
      {currentMode === mode && (
        <KIcon>
          <CheckIcon />
        </KIcon>
      )}
    </Pressable>
  )
}

export default function AppearanceScreen() {
  const theme = useTheme()
  const scrollInsets = usePlatformScrollInsets()

  const [colorSchemeQuery, setColorSchemeMutation] = useSelectedColorScheme()
  const [accentColorQuery, setAccentColorMutation] = useAccentColor()

  const colorScheme = colorSchemeQuery.data ?? "system"
  const accentColor = accentColorQuery.data ?? "#007AFF"
  const isUpdating = setColorSchemeMutation.isPending || setAccentColorMutation.isPending

  const handleThemeChange = async (newMode: ColorScheme) => {
    try {
      await setColorSchemeMutation.mutateAsync(newMode)
    } catch (error) {
      Alert.alert("Error", "Failed to update theme")
    }
  }

  const handleColorChange = async (newColor: string) => {
    try {
      await setAccentColorMutation.mutateAsync(newColor)
    } catch (error) {
      Alert.alert("Error", "Failed to update accent color")
    }
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.grayScale[1] }]}
      contentContainerStyle={{
        paddingTop: scrollInsets.top + constants.spacing[9],
        paddingBottom: scrollInsets.bottom + constants.spacing[4],
        paddingHorizontal: constants.spacing[3],
      }}
    >
      <View style={{ gap: constants.spacing[4] }}>
        <KListSection title="Theme">
          <KListItem>
            <View style={styles.sectionContent}>
              <ThemeOption
                mode="light"
                currentMode={colorScheme}
                title="Light"
                description="Always use light theme"
                icon={<SunIcon />}
                isUpdating={isUpdating}
                handleThemeChange={handleThemeChange}
              />
              <ThemeOption
                mode="dark"
                currentMode={colorScheme}
                title="Dark"
                description="Always use dark theme"
                icon={<MoonIcon />}
                isUpdating={isUpdating}
                handleThemeChange={handleThemeChange}
              />
              <ThemeOption
                mode="system"
                currentMode={colorScheme}
                title="System"
                description="Follow system preference"
                icon={<SmartphoneIcon />}
                isUpdating={isUpdating}
                handleThemeChange={handleThemeChange}
              />
            </View>
          </KListItem>
        </KListSection>

        <KListSection title="Accent Color">
          <KListItem>
            <View style={styles.colorSection}>
              <ColorPicker value={accentColor} onComplete={handleColorChange} />
              <KText style={[styles.colorDescription, { color: theme.grayScale[8] }]}>
                Choose your preferred accent color for buttons, links, and highlights throughout the app.
              </KText>
            </View>
          </KListItem>
        </KListSection>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sectionContent: {
    flex: 1,
    alignItems: "flex-start",
    gap: constants.spacing[2],
    padding: constants.spacing[2],
  },
  themeOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: constants.spacing[3],
    borderRadius: constants.radii[2],
    borderWidth: 1,
    gap: constants.spacing[2],
  },
  themeOptionContent: {
    flex: 1,
  },
  themeOptionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: constants.spacing[2],
  },
  themeOptionTitle: {
    fontSize: constants.fontSizes[3],
    fontWeight: constants.fontWeights.medium,
  },
  themeOptionDescription: {
    fontSize: constants.fontSizes[2],
  },
  colorSection: {
    gap: constants.spacing[3],
    padding: constants.spacing[2],
  },
  colorDescription: {
    fontSize: constants.fontSizes[2],
    lineHeight: constants.lineHeights[3],
  },
})
