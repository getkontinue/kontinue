import { useCallback } from "react"
import { FlatList, RefreshControl, View } from "react-native"

import { useSafeAreaInsets } from "react-native-safe-area-context"

import { $api } from "@/api"
import type { components } from "@/api/openapi"
import { KIcon, KListItem, KListSection, KText } from "@/components/ui"
import { useTheme } from "@/theme"

type NotificationResponse = components["schemas"]["NotificationResponse"]

export default function NotificationsScreen() {
  const theme = useTheme()
  const safeAreaInsets = useSafeAreaInsets()

  const notificationQuery = $api.useQuery("get", "/notifications")

  const markSeenMutation = $api.useMutation("put", "/notifications/{id}/seen", {
    onSuccess: () => {
      notificationQuery.refetch()
    },
  })

  const handleNotificationPress = useCallback(
    (notification: NotificationResponse) => {
      if (!notification.seen) {
        markSeenMutation.mutate({
          params: {
            path: { id: notification.id },
          },
        })
      }
      // TODO: Navigate to the notification's path if available
    },
    [markSeenMutation],
  )

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "note_created":
        return "file-plus"
      case "note_completed":
        return "check-circle"
      default:
        return "bell"
    }
  }

  const renderNotification = useCallback(
    ({ item: notification }: { item: NotificationResponse }) => (
      <KListItem onPress={() => handleNotificationPress(notification)}>
        <View style={{ flex: 1 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              marginBottom: 4,
            }}
          >
            <KIcon
              name={getNotificationIcon(notification.notification_type)}
              style={{
                color: notification.seen ? theme.grayScale[9] : theme.accentScale[9],
                marginRight: 8,
                marginTop: 2,
              }}
            />
            <View style={{ flex: 1 }}>
              <KText
                style={{
                  fontSize: 16,
                  fontWeight: notification.seen ? "normal" : "600",
                  color: theme.grayScale[12],
                  marginBottom: 2,
                }}
              >
                {notification.subject}
              </KText>
              <KText
                style={{
                  fontSize: 14,
                  color: theme.grayScale[11],
                  marginBottom: 6,
                }}
              >
                {notification.content}
              </KText>
              <KText
                style={{
                  fontSize: 12,
                  color: theme.grayScale[9],
                }}
              >
                {new Date(notification.created_at).toLocaleDateString()} •{" "}
                {new Date(notification.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </KText>
            </View>
            {!notification.seen && (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: theme.accentScale[9],
                  marginTop: 8,
                }}
              />
            )}
          </View>
        </View>
      </KListItem>
    ),
    [theme, handleNotificationPress],
  )

  const renderEmptyState = useCallback(
    () => (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 32,
        }}
      >
        <KText
          style={{
            fontSize: 18,
            color: theme.grayScale[11],
            textAlign: "center",
            marginBottom: 8,
          }}
        >
          No notifications yet
        </KText>
        <KText
          style={{
            fontSize: 14,
            color: theme.grayScale[9],
            textAlign: "center",
          }}
        >
          You'll see notifications here when someone creates or completes notes in your workspace.
        </KText>
      </View>
    ),
    [theme],
  )

  return (
    <View style={{ flex: 1, backgroundColor: theme.grayScale[1] }}>
      <FlatList
        data={[{ type: "content" }]}
        renderItem={() => (
          <View style={{ padding: 16, paddingBottom: safeAreaInsets.bottom + 80 }}>
            {notificationQuery.data?.length > 0 && (
              <KListSection title="Unread">
                {notificationQuery.data.map((notification) => (
                  <View key={notification.id}>{renderNotification({ item: notification })}</View>
                ))}
              </KListSection>
            )}

            {!notifications?.length && renderEmptyState()}
          </View>
        )}
        keyExtractor={() => "notifications"}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor={theme.accentScale[9]} />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  )
}
