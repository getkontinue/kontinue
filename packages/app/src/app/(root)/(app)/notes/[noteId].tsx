import { useLocalSearchParams } from "expo-router"

import { NoteScreen } from "@/components/screens/NoteScreen"

export default function EditNoteScreen() {
  const { noteId } = useLocalSearchParams<{ noteId: string }>()

  return <NoteScreen noteId={noteId} />
}
