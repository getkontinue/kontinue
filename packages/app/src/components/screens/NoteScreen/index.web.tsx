import { KModal } from "@/components/ui"

import { NoteScreen as NoteScreenContent, type NoteScreenProps } from "./NoteScreen"

export function NoteScreen(props: NoteScreenProps) {
  return (
    <KModal>
      <NoteScreenContent {...props} />
    </KModal>
  )
}
