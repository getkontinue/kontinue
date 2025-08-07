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
  keyValue?: any
  mergeExisting?: boolean
}

export function updateItemInList<T>(newItem: Record<string, any>, key: keyof T, options?: UpdateOptions) {
  return <TT extends T>(oldList: TT[] | undefined): TT[] => {
    if (!oldList) return []
    const newList = [...oldList]

    // @ts-ignore
    const itemKeyValue = newItem[key]
    const index = newList.findIndex(
      (item) => item[key] !== undefined && (item[key] === options?.keyValue || itemKeyValue),
    )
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
