import AsyncStorage from "@react-native-async-storage/async-storage"
import { useMutation, useQuery } from "@tanstack/react-query"

import { queryClient } from "@/api"

export const useHostOption = () => {
  const hostOption = useQuery({
    queryKey: ["storage", "host"],
    queryFn: async () => {
      let host: "cloud" | "hosted-instance" = "cloud"
      try {
        host = (await AsyncStorage.getItem("storage.host")) as "cloud" | "hosted-instance"
      } catch {}
      return host ?? "cloud"
    },
  })

  const hostOptionMutation = useMutation({
    mutationFn: async (newHost: "cloud" | "hosted-instance") => {
      try {
        queryClient.setQueryData(["storage", "host"], newHost)
        await AsyncStorage.setItem("storage.host", newHost)
      } catch (error) {
        console.error("Failed to set host option:", error)
      }
    },
  })

  return [hostOption, hostOptionMutation] as const
}

export const useHostUrl = () => {
  const hostUrl = useQuery({
    queryKey: ["storage", "host", "url"],
    queryFn: async () => {
      try {
        return await AsyncStorage.getItem("storage.host.url")
      } catch {
        return ""
      }
    },
  })

  const hostUrlMutation = useMutation({
    mutationFn: async (newUrl: string) => {
      try {
        queryClient.setQueryData(["storage", "host", "url"], newUrl)
        await AsyncStorage.setItem("storage.host.url", newUrl)
      } catch (error) {
        console.error("Failed to set host URL:", error)
      }
    },
  })

  return [hostUrl, hostUrlMutation] as const
}
