import React, { useEffect, useRef, useState } from "react"
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native"

import { KText } from "./KText"

interface KEditableTextProps extends TextInputProps {
  value: string
  onChangeText: (text: string) => void
  onBlur?: () => void
  placeholder?: string
  style?: object
  textStyle?: object
  multiline?: boolean
  numberOfLines?: number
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

  const handleBlur = () => {
    setIsEditing(false)
    onBlur?.()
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
