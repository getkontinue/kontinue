import { StyleSheet } from "react-native"

import { Button, Input, Text } from "@kontinue/ui/components"
import { Image } from "expo-image"

import ParallaxScrollView from "@/components/ParallaxScrollView"

export default function HomeScreen() {
  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: "#A1CEDC", dark: "#1D3D47" }}
      headerImage={<Image source={require("@/assets/images/partial-react-logo.png")} style={styles.reactLogo} />}
    >
      <Text>Schmello</Text>
      <Button>
        <Text>Click me!</Text>
      </Button>
      <Button disabled>
        <Text>Click me!</Text>
      </Button>
      <Button variant="soft">
        <Text>Click me!</Text>
      </Button>
      <Button variant="soft" disabled>
        <Text>Click me!</Text>
      </Button>
      <Button variant="outline">
        <Text>Click me!</Text>
      </Button>
      <Button variant="outline" disabled>
        <Text>Click me!</Text>
      </Button>
      <Button variant="ghost">
        <Text>Click me!</Text>
      </Button>
      <Button variant="ghost" disabled>
        <Text>Click me!</Text>
      </Button>
      <Input>
        <Button size="slot" icon variant="ghost">
          <Text>Test</Text>
        </Button>
        <Button size="slot">
          <Text>Test</Text>
        </Button>
        <Input.Slot />
        <Button size="slot">
          <Text>Test</Text>
        </Button>
      </Input>
      <Input variant="soft">
        <Button size="slot">
          <Text>Test</Text>
        </Button>
        <Button size="slot">
          <Text>Test</Text>
        </Button>
        <Input.Slot />
        <Button size="slot">
          <Text>Test</Text>
        </Button>
      </Input>
    </ParallaxScrollView>
  )
}

const styles = StyleSheet.create({
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepContainer: {
    gap: 8,
    marginBottom: 8,
  },
  reactLogo: {
    height: 178,
    width: 290,
    bottom: 0,
    left: 0,
    position: "absolute",
  },
})
