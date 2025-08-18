import { View } from "react-native"

import { Image } from "expo-image"
import { CircleDashed } from "lucide-react-native"
import { useTranslation } from "react-i18next"

import { constants } from "@/theme"

import { KIcon, KLabel, KListItem, KListSection, KText } from "./ui"
import { iconSizes } from "./ui/KIcon"
import type { KLabelProps } from "./ui/KLabel"
import { KModal, useModal } from "./ui/KModal"

export type PriorityOption = "default" | "high" | "higher" | "highest" | "low" | "lower" | "lowest"
type PriorityProps = Omit<KLabelProps, "children"> & {
  priority: PriorityOption
  onChange?: (priority: PriorityOption) => void
}

export const iconMap = {
  "chevron up": require("@/assets/images/icons/ChevronUp.png"),
  "chevron up double": require("@/assets/images/icons/ChevronUpDouble.png"),
  "chevron up triple": require("@/assets/images/icons/ChevronUpTriple.png"),
  "chevron down": require("@/assets/images/icons/ChevronDown.png"),
  "chevron down double": require("@/assets/images/icons/ChevronDownDouble.png"),
  "chevron down triple": require("@/assets/images/icons/ChevronDownTriple.png"),
} as const

export const priorityOptions = {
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

export function PriorityIcon({
  name,
  size = "regular",
  style,
  color,
}: {
  name: keyof typeof iconMap
  size?: keyof typeof iconSizes
  style?: any
  color?: string
}) {
  return (
    <Image
      source={iconMap[name]}
      style={[{ width: iconSizes[size], height: iconSizes[size] }, style]}
      tintColor={color}
    />
  )
}

type PriorityModalContentProps = {
  onChange?: (priority: PriorityOption) => void
}

function PriorityModalContent({ onChange }: PriorityModalContentProps) {
  const { t } = useTranslation()
  const modal = useModal()

  return (
    <KListSection>
      {Object.entries(priorityOptions).map(([option, def]) => (
        <KListItem
          key={option}
          onPress={() => {
            onChange?.(option as PriorityOption)
            modal.close()
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: constants.spacing[2] }}>
            {option === "default" ? (
              <KIcon size="slot" style={{ marginHorizontal: 3.5 }}>
                <CircleDashed />
              </KIcon>
            ) : (
              <PriorityIcon name={def.icon} color={def.color} />
            )}
            <KText>{t(def.key)}</KText>
          </View>
        </KListItem>
      ))}
    </KListSection>
  )
}

export function PriorityPicker({ priority, onChange, ...labelProps }: PriorityProps) {
  const { t } = useTranslation()

  const currentOption = priorityOptions[priority] || priorityOptions.default
  const title = t(currentOption.key)

  return (
    <KModal
      trigger={
        <KLabel variant="outline" {...labelProps}>
          {priority !== "default" && (
            <PriorityIcon name={currentOption.icon} color={currentOption.color} size={labelProps.size} />
          )}
          <KLabel.Slot>
            <KText>{title}</KText>
          </KLabel.Slot>
        </KLabel>
      }
      title="Assign a priority"
      description="Select a priority that best represents this note."
    >
      <PriorityModalContent onChange={onChange} />
    </KModal>
  )
}
