import { View } from "react-native"

type SwatchProps = {
  color: string
  size: number
}

export function Swatch({ color, size }: SwatchProps) {
  return (
    <View
      style={{
        backgroundColor: color,
        width: size,
        height: size,
        borderRadius: size / 2,
      }}
    />
  )
}
