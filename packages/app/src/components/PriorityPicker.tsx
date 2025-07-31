import { useState } from "react"
import { View } from "react-native"

import { useTranslation } from "react-i18next"

import { constants } from "@/theme"

import { KIcon, KLabel, KListItem, KListSection, KText } from "./ui"
import type { KLabelProps } from "./ui/KLabel"
import { KPopup } from "./ui/KPopup"

export type PriorityOption = "default" | "high" | "higher" | "highest" | "low" | "lower" | "lowest"
type PriorityProps = Omit<KLabelProps, "children"> & {
  priority: PriorityOption
  onChange?: (priority: PriorityOption) => void
}

const priorityOptions = {
  default: {
    color: "#000",
    key: "priority.default",
    icon: "chevron down" as const, // Default icon for no priority
  },
  high: {
    color: "#F1C647",
    key: "priority.high",
    icon: "chevron up" as const,
  },
  higher: {
    color: "#F18E47",
    key: "priority.higher",
    icon: "chevron up double" as const,
  },
  highest: {
    color: "#F15B47",
    key: "priority.highest",
    icon: "chevron up triple" as const,
  },
  low: {
    color: "#47C1F1",
    key: "priority.low",
    icon: "chevron down" as const,
  },
  lower: {
    color: "#4785F1",
    key: "priority.lower",
    icon: "chevron down double" as const,
  },
  lowest: {
    color: "#9F47F1",
    key: "priority.lowest",
    icon: "chevron down triple" as const,
  },
} as const

export function PriorityPicker({ priority, onChange, ...labelProps }: PriorityProps) {
  const { t } = useTranslation()
  const currentOption = priorityOptions[priority] || priorityOptions.default
  const title = t(currentOption.key)

  const [popupOpen, setPopupOpen] = useState(false)

  return (
    <KPopup
      open={popupOpen}
      onOpen={() => setPopupOpen(true)}
      onClose={() => setPopupOpen(false)}
      trigger={
        <KLabel variant="outline" {...labelProps}>
          {priority !== "default" && <KIcon name={currentOption.icon} color={currentOption.color} />}
          <KLabel.Slot>
            <KText>{title}</KText>
          </KLabel.Slot>
        </KLabel>
      }
    >
      <KListSection title="Assign a priority">
        {Object.entries(priorityOptions).map(([option, def]) => (
          <KListItem
            key={option}
            onPress={() => {
              onChange?.(option as PriorityOption)
              setPopupOpen(false)
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[2] }}>
              {option === "default" ? <View /> : <KIcon name={def.icon} color={def.color} />}
              <KText>{t(def.key)}</KText>
            </View>
          </KListItem>
        ))}
      </KListSection>
    </KPopup>
  )
}
