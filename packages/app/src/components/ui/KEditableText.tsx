import { useEffect, useRef, useState } from "react"
import {
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputFocusEventData,
  type TextInputProps,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native"

import { KText } from "./KText"

interface KEditableTextProps extends Omit<TextInputProps, "style"> {
  style?: ViewStyle
  textStyle?: TextStyle
}

export function KEditableText({
  style,
  textStyle,
  onBlur,
  multiline = false,
  numberOfLines = 1,
  value,
  defaultValue,
  placeholder,
  ...props
}: KEditableTextProps) {
  const [isEditing, setIsEditing] = useState(false)
  const inputRef = useRef<TextInput>(null)
  const [internalValue, setInternalValue] = useState(defaultValue || value || "")

  const handlePress = () => {
    setIsEditing(true)
  }

  const handleBlur = (e: NativeSyntheticEvent<TextInputFocusEventData>) => {
    setIsEditing(false)
    onBlur?.(e)
  }

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isEditing])

  if (isEditing) {
    return (
      <View style={[styles.container, style]}>
        <TextInput
          {...props}
          defaultValue={internalValue}
          ref={inputRef}
          onBlur={handleBlur}
          style={[styles.input, textStyle]}
          multiline={multiline}
          numberOfLines={numberOfLines}
          autoFocus
          onChangeText={(text) => {
            setInternalValue(text)
            props.onChangeText?.(text)
          }}
        />
      </View>
    )
  }

  return (
    <Pressable onPress={handlePress} style={[styles.container, style]}>
      <KText style={[styles.text, textStyle]} numberOfLines={multiline ? undefined : 1}>
        {internalValue || placeholder}
      </KText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  text: {
    fontSize: 16,
    color: "#000000",
    lineHeight: 22,
  },
  input: {
    fontSize: 16,
    color: "#000000",
    lineHeight: 22,
    padding: 0,
    margin: 0,
    backgroundColor: "transparent",
    borderWidth: 0,
  },
})
