import { useState } from "react"
import { FlatList, type FlatListProps, type ListRenderItem, View } from "react-native"

type GridProps<ItemT> = FlatListProps<ItemT> & {
  numColumns: number
  renderItem: ListRenderItem<ItemT>
  gap?: number
}

export function Grid<T>(props: GridProps<T>) {
  const [frame, setFrame] = useState({ width: 1, height: 1 })
  const availableWidth = frame.width - (props.numColumns - 1) * (props.gap || 0)

  return (
    <FlatList
      {...props}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout
        setFrame({ width, height })
      }}
      renderItem={(renderItemProps) => (
        <View style={{ flex: 1 / props.numColumns, height: availableWidth / props.numColumns }}>
          {props.renderItem(renderItemProps)}
        </View>
      )}
      columnWrapperStyle={{ flexDirection: "row", gap: props.gap || 0 }}
      contentContainerStyle={[{ gap: props.gap || 0 }, props.contentContainerStyle]}
      numColumns={props.numColumns}
    />
  )
}
