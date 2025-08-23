import type { Pagination } from "@/hooks/usePaginatedData"

export function mapItemIntoList<T>(newItem: T, key: keyof T, options?: { behaviour: "prepend" | "append" }) {
  return (oldList: T[] | undefined): T[] => {
    if (!oldList) return [newItem]
    const newList = [...oldList]
    const index = newList.findIndex((item) => item[key] === newItem[key])
    if (index !== -1) {
      newList[index] = newItem
    } else {
      if (options?.behaviour === "append") {
        newList.push(newItem)
      } else {
        newList.unshift(newItem)
      }
    }
    return newList
  }
}

type UpdateOptions = {
  mergeExisting?: boolean
}

export function updateItemInList<T>(newItem: Record<string, any>, key: keyof T, options?: UpdateOptions) {
  return <TT extends T>(oldList: TT[] | undefined): TT[] => {
    if (!oldList) return []
    const newList = [...oldList]

    // @ts-ignore
    const itemKeyValue = newItem[key]
    const index = newList.findIndex((item) => item[key] !== undefined && item[key] === itemKeyValue)
    if (index !== -1) {
      if (options?.mergeExisting ?? true) {
        newList[index] = { ...newList[index], ...newItem }
      } else {
        newList[index] = newItem as TT
      }
    }
    return newList
  }
}

export function removeItemFromList<T>(key: keyof T, value: any) {
  return <TT extends T>(oldList: TT[] | undefined): TT[] => {
    if (!oldList) return []
    return oldList.filter((item) => item[key] !== value)
  }
}

/**
 * Move an array item to a different position. Returns a new array with the item moved to the new position.
 * Taken from clauderic/dnd-kit https://github.com/clauderic/dnd-kit/blob/master/packages/sortable/src/utilities/arrayMove.ts
 */
export function arrayMove<T>(array: T[], from: number, to: number): T[] {
  const newArray = array.slice()
  newArray.splice(to < 0 ? newArray.length + to : to, 0, newArray.splice(from, 1)[0])

  return newArray
}

export function arrayMovePaginated<
  PageKey extends string,
  T extends Record<string, any>,
  Page extends Record<PageKey, T>,
  PP,
>(
  pageKey: PageKey,
  data: { pages: Page[]; pageParams: PP },
  from: number,
  to: number,
): { pages: Page[]; pageParams: PP } {
  const newArray = { ...data }

  let fromPage = -1
  let toPage = -1
  let trackingIndex = 0
  for (let i = 0; i < newArray.pages.length; i++) {
    const pageData = newArray.pages[i][pageKey]
    if (trackingIndex + pageData.length > from) {
      fromPage = i
    }
    if (trackingIndex + pageData.length > to) {
      toPage = i
      break
    }
    trackingIndex += pageData.length
  }
  if (fromPage === -1 || toPage === -1 || fromPage === toPage) {
    return newArray
  }

  const fromPageData = newArray.pages[fromPage][pageKey]
  const toPageData = newArray.pages[toPage][pageKey]

  if (!fromPageData || !toPageData) return newArray

  const item = fromPageData.splice(from, 1)[0]
  toPageData.splice(to, 0, item)

  newArray.pages[fromPage][pageKey] = fromPageData
  newArray.pages[toPage][pageKey] = toPageData

  return newArray
}

export function mapItemIntoPaginatedList<
  PageKey extends string,
  T extends Record<string, any>,
  Page extends Record<PageKey, T[]> & Pagination,
  PP extends unknown[],
>(pageKey: PageKey, newItem: T, key: keyof T, options?: { behaviour: "prepend" | "append" }) {
  return (oldPages: { pages: Page[]; pageParams: PP } | undefined): { pages: Page[]; pageParams: PP } => {
    if (!oldPages) return { pages: [], pageParams: [] } as any
    const newPages = { ...oldPages }
    const pageIndex = newPages.pages.findIndex((page) => page[pageKey].some((item: T) => item[key] === newItem[key]))

    if (pageIndex !== -1) {
      newPages.pages = newPages.pages.map((page, i) => {
        if (i !== pageIndex) return page
        const itemIndex = page[pageKey].findIndex((item: T) => item[key] === newItem[key])
        return {
          ...page,
          [pageKey]: page[pageKey].map((item, cmpIndex) => {
            if (itemIndex === cmpIndex) {
              return newItem as T
            }
            return item
          }),
        }
      })
    } else {
      if (options?.behaviour === "append") {
        newPages.pages = newPages.pages.map((page, i) => {
          if (i !== 0) return page
          return {
            ...page,
            [pageKey]: [...page[pageKey], newItem],
          }
        })
      } else {
        newPages.pages = newPages.pages.map((page, i) => {
          if (i !== newPages.pages.length - 1) return page
          return {
            ...page,
            [pageKey]: [newItem, ...page[pageKey]],
          }
        })
      }
    }

    return newPages
  }
}

export function updateItemInPaginatedList<
  PageKey extends string,
  T extends Record<string, any>,
  Page extends Record<PageKey, T[]> & Pagination,
  PP extends unknown[],
>(pageKey: PageKey, newItem: T, key: keyof T, options?: UpdateOptions) {
  return <TTPage extends Page>(
    oldPages: { pages: TTPage[]; pageParams: PP } | undefined,
  ): { pages: TTPage[]; pageParams: PP } => {
    if (!oldPages) return { pages: [], pageParams: [] } as any
    const newPages = { ...oldPages }
    const itemKeyValue = newItem[key]

    const pageIndex = newPages.pages.findIndex((page) =>
      page[pageKey].some((item: T) => item[key] !== undefined && item[key] === itemKeyValue),
    )
    console.log(oldPages, newItem, key, pageIndex, pageKey)

    if (pageIndex !== -1) {
      newPages.pages = newPages.pages.map((page, i) => {
        if (i !== pageIndex) return page
        return {
          ...page,
          [pageKey]: newPages.pages[pageIndex][pageKey].map((item: T) => {
            if (item[key] !== undefined && item[key] === itemKeyValue) {
              if (options?.mergeExisting ?? true) {
                console.log(333, item, newItem)
                return { ...item, ...newItem }
              } else {
                return newItem as T
              }
            }
            return item
          }),
        }
      })
    }

    return newPages
  }
}

export function removeItemFromPaginatedList<
  PageKey extends string,
  T extends Record<string, any>,
  Page extends Record<PageKey, T[]> & Pagination,
  PP extends unknown[],
>(pageKey: PageKey, key: keyof T, value: any) {
  return <TTPage extends Page>(
    oldPages: { pages: TTPage[]; pageParams: PP } | undefined,
  ): { pages: TTPage[]; pageParams: PP } => {
    if (!oldPages) return { pages: [], pageParams: [] } as any
    const newPages = { ...oldPages }
    newPages.pages = newPages.pages.map((page) => {
      return {
        ...page,
        [pageKey]: page[pageKey].filter((item: T) => item[key] !== value),
      }
    })
    return newPages
  }
}
