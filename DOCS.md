## Custom order

To support custom ordering of items it is required to track a custom order field in the database for each item (and potentially again for each list). This field can then be used to sort the items when fetching them from the database.

Conceptually there are multiple ways to implement such a custom order in a list:

1. The naive solution, a simple integer field that is incremented by one for each item in the list. This requires updating all items in the list when moving an item from position 3 to position 2, for example, which can be inefficient for large lists.

2. Inserting all items with a gap between them, e.g. 0, 1000, 2000, etc. This allows for inserting new items in between existing items without having to update all other items. So moving an item from position 3 to position 2 would only require changing the order of the item at position 3 to 1500. This is way more efficient, but still requires re-syncing once collisions occur, basically requiring a reordering of all items in the list. On top of this, often this approach is accompanied by a scheduled re-alignment of the order field to avoid collisions in the first place.

The second approach incurs a lot of added complexity for this service, especially when considering that re-alignment will have to be synced with the offline-first context. It represents a lot of work to implement and maintain for this feature, where really the database should be able to handle the relatively small amount of data that is being synced. Therefore, the first approach is used for now, which is simple and works well for small lists. If this becomes a problem in the future, the second approach can be implemented later on.
