/**
 * While react-query enables data caching betweem requests, we run into a bit of trouble when the requests (such as the /me ping) fail and we want to redirect the user to the sign-in page.
 * Every time we try to access the /me endpoint, it will return an error and the query will not be cached. This will cause an infinite loop of loading states between screens.
 */

import { createContext, useContext, useMemo } from "react"

import { $api } from "@/api"
import type { paths } from "@/api/openapi"

type MeData = paths["/users/me"]["get"]["responses"]["200"]["content"]["application/json"]
type Me =
  | {
      isAuthLoading: true
      isAuthenticated: false
      me: undefined
    }
  | {
      isAuthLoading: false
      isAuthenticated: true
      me: MeData
    }
  | {
      isAuthLoading: false
      isAuthenticated: false
      me: undefined
    }

export const MeContext = createContext<Me | null>(null)

type MeProviderProps = {
  children: React.ReactNode
}
export function MeProvider({ children }: MeProviderProps) {
  const meQuery = $api.useQuery("get", "/users/me")

  const isAuthLoading = meQuery.isPending
  const isAuthenticated = meQuery.data?.id !== undefined

  const me = useMemo(
    () =>
      ({
        me: isAuthenticated ? meQuery.data : undefined,
        isAuthLoading,
        isAuthenticated,
      }) as Me,
    [meQuery.data, isAuthLoading, isAuthenticated],
  )

  return <MeContext.Provider value={me}>{children}</MeContext.Provider>
}

export function useMe() {
  const me = useContext(MeContext)
  if (!me) {
    throw new Error("useMe must be used within a MeProvider")
  }
  return me
}
