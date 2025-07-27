import { Platform } from "react-native"

import AsyncStorage from "@react-native-async-storage/async-storage"
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister"
import { MutationCache, QueryClient } from "@tanstack/react-query"
import type { AsyncStorage as RQAsyncStorage } from "@tanstack/react-query-persist-client"
import createFetchClient, { type Client, type FetchResponse } from "openapi-fetch"
import createClient, { type OpenapiQueryClient, type QueryOptionsFunction } from "openapi-react-query"

import { SecureTokenStorage } from "../util/secureStorage"
import type { paths } from "./openapi"

type HttpMethod = "get" | "post" | "put" | "patch" | "delete" | "head" | "options" | "trace"
type Paths = paths

type ValidMethodsForPath<P extends keyof Paths> = {
  [K in keyof Paths[P]]: Paths[P][K] extends undefined ? never : K
}[keyof Paths[P]]

export function invalidateQueries<P extends keyof Paths, M extends ValidMethodsForPath<P>>(method: M, path: P) {
  queryClient.invalidateQueries({
    queryKey: [method, path],
  })
}

type QueryOptionsFn<T extends {}> = QueryOptionsFunction<T, `${string}/${string}`>

export function setQueryData<
  QO extends QueryOptionsFn<Paths>,
  RQO extends ReturnType<QO>,
  M extends RQO["queryKey"][0],
  P extends RQO["queryKey"][1],
  D extends Paths[P][M] extends { responses: { "200": { content: { "application/json": infer R } } } } ? R : never,
>(opt: RQO, data: D | ((oldData: D) => D)) {
  queryClient.setQueryData(opt.queryKey, data)
}

export type API = OpenapiQueryClient<Paths> & {
  invalidateQueries: typeof invalidateQueries
  setQueryData: typeof setQueryData
}

export let fetchClient: Client<Paths, `${string}/${string}`>
export let $api: API

export function updateBaseUrl(url: string) {
  fetchClient = createFetchClient<Paths>({
    baseUrl: url,
    credentials: "include",
  })

  // Add middleware to include Authorization header from SecureStore
  fetchClient.use({
    async onRequest({ request }) {
      const token = await SecureTokenStorage.getToken()
      if (token) {
        request.headers.set("Authorization", `Bearer ${token}`)
      }
      return request
    },
    async onResponse({ response }) {
      // Clear token on authentication errors
      if (response.status === 401) {
        await SecureTokenStorage.removeToken()
      }
      return response
    },
  })

  $api = createClient(fetchClient) as API
  $api.invalidateQueries = invalidateQueries
  $api.setQueryData = setQueryData

  const originalUseMutation = $api.useMutation

  // Inject the method and path into the mutation payload itself, this is later extracted but allows us to define a single default mutation to resum previous mutations.
  // @ts-ignore
  $api.useMutation = (method, path, options) => {
    const result = originalUseMutation(method, path, options)
    const origMutate = result.mutate
    result.mutate = (payload, options) => {
      const newPayload = {
        ...payload,
        meta: {
          method,
          path,
        },
      }
      return origMutate(newPayload, options)
    }
    return result
  }
}
updateBaseUrl(process.env.EXPO_PUBLIC_API_URL!)

export const queryPersister = createAsyncStoragePersister({
  storage: Platform.select({
    web: globalThis.localStorage as RQAsyncStorage,
    native: AsyncStorage,
  }),
  throttleTime: 1000,
})

/**
 * Adapted from the fetch client implementation in openapi-react-query.
 * Reference: https://github.com/openapi-ts/openapi-typescript/blob/c53536c649dae8dd71988d1e59f56a7f405888e0/packages/openapi-react-query/src/index.ts#L260
 */
type DefaultMutationFnProps = Record<string, unknown> & {
  meta?: {
    method: HttpMethod
    path: keyof Paths
  }
}

async function defaultMutationFn<TData extends FetchResponse<Paths, unknown, keyof paths>, TVariables = unknown>(
  props: TVariables,
): Promise<TData> {
  const { meta, ...init } = props as DefaultMutationFnProps
  if (!meta) {
    throw new Error("Mutation payload must contain a meta object with method and path.")
  }

  const { method, path } = meta

  const mth = method.toUpperCase() as Uppercase<HttpMethod>
  const fn = fetchClient[mth]

  // @ts-ignore: Will be safe as it's automatically injected by the useMutation hook.
  const { data, error } = await fn(path, init)
  if (error) {
    throw error
  }

  return data
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 0,
      gcTime: Infinity,
    },
    mutations: {
      retry: 0,
      gcTime: Infinity,
      mutationFn: defaultMutationFn,
    },
  },
  mutationCache: new MutationCache({
    onSuccess: (data) => {},
    onError: (error) => {},
  }),
})

export { queryClient }
