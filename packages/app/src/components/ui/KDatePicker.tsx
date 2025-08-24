import { useState } from "react"
import { StyleSheet, View, type ViewStyle } from "react-native"

import DateTimePicker, { type DateType, useDefaultStyles } from "react-native-ui-datepicker"

import { parseDate } from "@/localisation/dates"
import { constants } from "@/theme/constants"

import { KButton } from "./KButton"
import { KModal, useModal } from "./KModal"
import { KText } from "./KText"

type PickerModalProps = {
  selectedDate: DateType
  handleDateChange: (params: { date: DateType }) => void
  handleConfirm: () => void
}

function PickerModal({ selectedDate, handleDateChange, handleConfirm }: PickerModalProps) {
  const modal = useModal()
  const defaultStyles = useDefaultStyles()

  return (
    <>
      <DateTimePicker mode="single" timePicker date={selectedDate} onChange={handleDateChange} styles={defaultStyles} />
      <View style={styles.buttonRow}>
        <KButton onPress={() => modal.close()} variant="outline">
          <KText>Cancel</KText>
        </KButton>
        <KButton
          variant="soft"
          onPress={() => {
            handleConfirm?.()
            modal.close()
          }}
        >
          <KText>Confirm</KText>
        </KButton>
      </View>
    </>
  )
}

export interface KDatePickerProps {
  initialDate?: DateType
  onChange?: (date: Date) => void
  trigger: React.ReactNode
  disabled?: boolean
  style?: ViewStyle
}

export function KDatePicker({ initialDate, onChange, trigger, disabled = false }: KDatePickerProps) {
  const [selected, setSelected] = useState<DateType>(initialDate)
  const [isVisible, setIsVisible] = useState(false)

  const handleDateChange = ({ date }: { date: DateType }) => {
    setSelected(date)
  }

  const handleConfirm = () => {
    onChange?.(parseDate(selected)!)
  }

  return (
    <KModal
      trigger={trigger}
      disabled={disabled}
      onOpen={() => setIsVisible(true)}
      onClose={() => setIsVisible(false)}
      open={isVisible}
    >
      <PickerModal selectedDate={selected} handleDateChange={handleDateChange} handleConfirm={handleConfirm} />
    </KModal>
  )
}

const styles = StyleSheet.create({
  buttonRow: {
    flexDirection: "row",
    gap: constants.spacing[2],
    justifyContent: "flex-end",
  } as ViewStyle,
})
