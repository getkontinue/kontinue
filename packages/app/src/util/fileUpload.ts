import { File } from "expo-file-system"

import type { MediaFileItem } from "@/components/MediaUpload"

export function assetToBlob(file: MediaFileItem): File | undefined {
  return new File(file.uri)
}
