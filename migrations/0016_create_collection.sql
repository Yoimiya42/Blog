-- Collections of life list entries under FR-LIFE-13 and ADR-0048. A playlist
-- is a collection of songs. `category` is checked by the application, as is
-- item.type. updated_at is the optimistic concurrency token, as for item.
CREATE TABLE collection (
  -- Part of the public address, /life/lists/<id>: never changed or reused.
  id TEXT PRIMARY KEY NOT NULL,
  -- Every work of a collection belongs to this category.
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  -- 1 shows numbers. The works have an order either way.
  ranked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  deleted_at INTEGER,
  CONSTRAINT collection_id_check
    CHECK (length(id) = 12 AND id NOT GLOB '*[^a-z0-9]*'),
  CONSTRAINT collection_title_check CHECK (length(title) > 0),
  CONSTRAINT collection_ranked_check CHECK (ranked IN (0, 1))
)
STRICT;

-- A deleted entry keeps its row and is left out when a collection is read.
CREATE TABLE collection_item (
  collection_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  CONSTRAINT collection_item_pk PRIMARY KEY (collection_id, item_id),
  CONSTRAINT collection_item_collection_id_fk
    FOREIGN KEY (collection_id) REFERENCES collection (id)
      ON DELETE CASCADE,
  CONSTRAINT collection_item_item_id_fk
    FOREIGN KEY (item_id) REFERENCES item (id)
      ON DELETE CASCADE,
  CONSTRAINT collection_item_position_check CHECK (position >= 0),
  CONSTRAINT collection_item_position_uq UNIQUE (collection_id, position)
)
STRICT;
