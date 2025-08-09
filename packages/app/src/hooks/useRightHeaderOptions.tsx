import { View } from "react-native"

import { DrawerActions } from "@react-navigation/native"
import { router, type Stack, useNavigation } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { KButton, KIcon } from "@/components/ui"
import { constants } from "@/theme"

type StackScreenOptions = Parameters<typeof Stack.Screen>[0]["options"]

export function useRightHeaderOptions() {
  const navigation = useNavigation()
  const safeAreaInsets = useSafeAreaInsets()

  return {
    headerRightContainerStyle: {
      alignItems: "flex-start",
      marginTop: constants.spacing[2],
      paddingTop: safeAreaInsets.top,
    },
    headerRight: () => (
      <View style={{ marginRight: constants.spacing[2], flexDirection: "row", gap: constants.spacing[1] }}>
        <KButton
          variant="ghost"
          onPress={() => {
            router.push("/search")
          }}
        >
          <KIcon name="search" size="slot" />
        </KButton>
        <KButton
          variant="ghost"
          onPress={() => {
            navigation.dispatch(DrawerActions.toggleDrawer())
          }}
        >
          <KIcon name="user" size="slot" />
        </KButton>
      </View>
    ),
  } as StackScreenOptions
}
