import { Dimensions } from "react-native"

const { width } = Dimensions.get("window")

export function getLayout() {
  if (width < 768) {
    return "mobile"
  }
  return "desktop"
}

export function select<T>(selector: { mobile: T; desktop: T }): T | undefined {
  const layout = getLayout()
  return selector[layout]
}
