import React, { useEffect, useRef, useState } from "react"
import { Pressable, StyleSheet, TextInput, View } from "react-native"

import { KText } from "./KText"

interface KEditableTextProps {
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
  value,
  onChangeText,
  onBlur,
  placeholder,
  style,
  textStyle,
  multiline = false,
  numberOfLines = 1,
}: KEditableTextProps) {
  const [isEditing, setIsEditing] = useState(false)
  const inputRef = useRef<TextInput>(null)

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
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onBlur={handleBlur}
          placeholder={placeholder}
          style={[styles.input, textStyle]}
          multiline={multiline}
          numberOfLines={numberOfLines}
          autoFocus
        />
      </View>
    )
  }

  return (
    <Pressable onPress={handlePress} style={[styles.container, style]}>
      <KText style={[styles.text, textStyle]} numberOfLines={multiline ? undefined : 1}>
        {value || placeholder}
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
