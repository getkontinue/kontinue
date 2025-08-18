import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query"

export type Pagination = {
  page: number
  next_page_available: boolean
  prev_page_available: boolean
  total_pages: number
  total_count: number
}

export function usePaginatedData<
  PK extends string,
  T extends UseInfiniteQueryResult<InfiniteData<Record<PK, any>, unknown>, unknown>,
  D extends NonNullable<T["data"]>["pages"][number][PK],
>(
  query: T,
  pageKey: PK,
): {
  data: D
} {
  return {
    data: (query.data?.pages.flatMap((page) => page[pageKey] ?? []) ?? []) as D,
  }
}
