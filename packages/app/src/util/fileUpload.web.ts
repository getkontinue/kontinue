import type { MediaFileItem } from "@/components/MediaUpload"

export function assetToBlob(file: MediaFileItem): File | undefined {
  return file.file
}
