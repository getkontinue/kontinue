import { StyleSheet, Text, TouchableOpacity, View } from "react-native"

import type { EditorAction, EditorState } from "./shared"

type ToolbarProps = {
  editorState: EditorState
  onAction: (action: EditorAction) => void
}

export function Toolbar({ editorState, onAction }: ToolbarProps) {
  return (
    <View style={styles.actions}>
      <TouchableOpacity
        onPress={() => onAction("toggleBold")}
        style={[styles.actionDefault, editorState.isBold ? styles.actionActive : styles.actionInactive]}
      >
        <Text>Bold</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onAction("toggleItalic")}
        style={[styles.actionDefault, editorState.isItalic ? styles.actionActive : styles.actionInactive]}
      >
        <Text>Italic</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onAction("toggleListItem")}
        style={[styles.actionDefault, editorState.isBulletList ? styles.actionActive : styles.actionInactive]}
      >
        <Text>Toggle List</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onAction("sinkListItem")}
        style={[styles.actionDefault, !editorState.canSinkListItem ? styles.actionDisabled : {}]}
      >
        <Text>Sink List item</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => onAction("liftListItem")}
        style={[styles.actionDefault, !editorState.canLiftListItem ? styles.actionDisabled : {}]}
      >
        <Text>Lift List item</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 4, padding: 4 },
  actionDefault: {
    padding: 4,
    borderRadius: 6,
  },
  actionActive: { backgroundColor: "rgba(0,0,0,0.1)" },
  actionInactive: {},
  actionDisabled: {
    opacity: 0.5,
  },
})
