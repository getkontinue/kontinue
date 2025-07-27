import { Animated, type StyleProp, type ViewStyle } from "react-native"

import { useTheme } from "@/theme"

type BlurBackgroundViewProps = {
  style?: ViewStyle | Animated.WithAnimatedValue<StyleProp<ViewStyle>>
  children?: React.ReactNode
}

export function BlurBackgroundView(props?: BlurBackgroundViewProps) {
  const theme = useTheme()
  return (
    <Animated.View
      style={[
        props?.style,
        {
          flex: 1,
          backgroundColor: theme.graySurface,
        },
      ]}
    >
      {props?.children}
    </Animated.View>
  )
}
