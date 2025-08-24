import { Alert, Dimensions, Platform, View } from "react-native"

import { Link, router, Stack, useGlobalSearchParams } from "expo-router"
import { EllipsisIcon, TrashIcon } from "lucide-react-native"

import { $api } from "@/api"
import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { KButton, KIcon, KListItem, KListSection, KModal, KText } from "@/components/ui"
import { constants, useTheme } from "@/theme"
import { removeItemFromList } from "@/util/array"

const { width } = Dimensions.get("window")

type MediaRightHeaderProps = {
  mediaId: string
}

function MediaRightHeader({ mediaId }: MediaRightHeaderProps) {
  const { noteId } = useGlobalSearchParams<{ noteId: string }>()

  const noteMedia = $api.useQuery("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })
  const noteMediaOptions = $api.queryOptions("get", "/notes/{id}/media", {
    params: { path: { id: noteId } },
  })
  const currentMedia = noteMedia.data?.find((item) => item.id === mediaId)
  const deleteMediaMutation = $api.useMutation("delete", "/notes/{id}/media/{media_id}", {
    onMutate: () => {
      $api.setQueryData(noteMediaOptions, (oldData) => {
        if (!oldData) return []
        return removeItemFromList("id", mediaId)(oldData)
      })
      router.back()
    },
  })

  return (
    <View
      style={{
        marginRight: Platform.select({ web: constants.spacing[4], default: 0 }),
      }}
    >
      <KModal
        trigger={
          <KIcon size="slot" color="accent">
            <EllipsisIcon />
          </KIcon>
        }
      >
        <KListSection title="Media actions">
          <KListItem
            onPress={() => {
              Alert.alert("Delete Media", `Are you sure you want to delete ${currentMedia?.file_name}?`, [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () => {
                    deleteMediaMutation.mutate({
                      params: { path: { id: noteId!, media_id: mediaId! } },
                    })
                  },
                },
              ])
            }}
          >
            <View style={KListItem.RowStyle}>
              <KIcon size="slot">
                <TrashIcon />
              </KIcon>
              <KText>Delete</KText>
            </View>
          </KListItem>
        </KListSection>
      </KModal>
    </View>
  )
}

export default function MediaLayout() {
  const isPresented = router.canGoBack()
  const theme = useTheme()

  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="[mediaId]"
        options={({ route }) => ({
          headerTransparent: true,
          headerBackground: () => <BlurBackgroundView />,
          webModalStyle: {
            width: width * 0.85,
          },
          headerTitle: "",
          headerLeft: () => {
            return (
              <View
                style={{
                  marginLeft: Platform.select({ web: constants.spacing[4], default: 0 }),
                }}
              >
                {isPresented ? (
                  <Link href="../">
                    <KButton variant="ghost" style={{ paddingHorizontal: 0 }}>
                      <KText style={{ fontSize: 17, fontWeight: 300 }}>Close</KText>
                    </KButton>
                  </Link>
                ) : null}
              </View>
            )
          },
          headerRight: () => <MediaRightHeader mediaId={route.params?.mediaId} />,
          contentStyle: {
            backgroundColor: theme.grayScale[1],
          },
          presentation: "modal",
        })}
      />
    </Stack>
  )
}
