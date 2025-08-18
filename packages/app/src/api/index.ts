import { Platform } from "react-native"

import AsyncStorage from "@react-native-async-storage/async-storage"
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister"
import { type InfiniteData, MutationCache, QueryClient } from "@tanstack/react-query"
import type { AsyncStorage as RQAsyncStorage } from "@tanstack/react-query-persist-client"
import Constants from "expo-constants"
import createFetchClient, { type Client, type FetchResponse } from "openapi-fetch"
import createClient, { type OpenapiQueryClient, type QueryOptionsFunction } from "openapi-react-query"

import type { paths } from "./openapi"

type HttpMethod = "get" | "post" | "put" | "patch" | "delete" | "head" | "options" | "trace"
type Paths = paths

type ValidMethodsForPath<P extends keyof Paths> = {
  [K in keyof Paths[P]]: Paths[P][K] extends undefined ? never : K
}[keyof Paths[P]]

const manifestUrl = Constants.expoConfig?.hostUri
const manifestUrlHost = manifestUrl ? new URL(`http://${manifestUrl}`).hostname : null
const devHostUri = `http://${manifestUrlHost || "localhost"}:3000`

export function invalidateQueries<QO extends QueryOptionsFn<Paths>, RQO extends ReturnType<QO>>(opt: RQO): void {
  queryClient.invalidateQueries({
    queryKey: opt.queryKey,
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
export function setInfiniteQueryData<
  QO extends QueryOptionsFn<Paths>,
  RQO extends ReturnType<QO>,
  M extends RQO["queryKey"][0],
  P extends RQO["queryKey"][1],
  D extends Paths[P][M] extends { responses: { "200": { content: { "application/json": infer R } } } } ? R : never,
>(opt: RQO, data: InfiniteData<D> | ((oldData: InfiniteData<D>) => InfiniteData<D>)) {
  // const infiniteQueryKey = [opt.queryKey[0], opt.queryKey[1]] as const
  queryClient.setQueryData(opt.queryKey, data)
}

export type API = OpenapiQueryClient<Paths> & {
  invalidateQueries: typeof invalidateQueries
  setQueryData: typeof setQueryData
  setInfiniteQueryData: typeof setInfiniteQueryData
}

export const cloudUrl = Platform.select({
  web: process.env.EXPO_PUBLIC_API_URL || devHostUri,
  default: __DEV__ ? devHostUri : process.env.EXPO_PUBLIC_API_URL || devHostUri,
})

export let baseUrl: string = cloudUrl

export let fetchClient: Client<Paths, `${string}/${string}`>
export let $api: API

export function updateBaseUrl(url: string) {
  baseUrl = url
  fetchClient = createFetchClient<Paths>({
    baseUrl: url,
    credentials: "include",
  })

  $api = createClient(fetchClient) as API
  $api.invalidateQueries = invalidateQueries
  $api.setQueryData = setQueryData
  $api.setInfiniteQueryData = setInfiniteQueryData

  const useOrigMutation = $api.useMutation

  // Inject the method and path into the mutation payload itself, this is later extracted but allows us to define a single default mutation to resum previous mutations.
  // @ts-ignore
  $api.useMutation = (method, path, options) => {
    // By injecting a default scope we ensure that all mutations of the same scope are executed in order
    // Most of the time this will be desirable for ALL mutations
    const scopedOptions = {
      ...(options || {}),
      scope: {
        ...(options?.scope || {}),
        id: options?.scope?.id || "ordered",
      },
    }

    // @ts-ignore
    const result = useOrigMutation(method, path, scopedOptions)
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
updateBaseUrl(baseUrl)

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
