-- Life list entries under FR-LIFE and ADR-0048. One table serves every
-- category. `type`, `status`, `pace`, `source`, and `facet` are checked by the
-- application: SQLite changes a CHECK only by rebuilding the table.
-- updated_at is the optimistic concurrency token, as for post.
CREATE TABLE item (
  -- Part of the public address (ADR-0047): never changed or reused.
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  original_title TEXT,
  -- Language tag of original_title.
  original_language TEXT,
  creator TEXT,
  year INTEGER,
  status TEXT NOT NULL,
  pace TEXT,
  -- NULL is "not rated", never zero.
  score INTEGER,
  -- The owner's own line. Catalogue text never goes here (FR-LIFE-05).
  recommendation TEXT NOT NULL DEFAULT '',
  cover_id TEXT,
  source TEXT,
  external_id TEXT,
  external_url TEXT,
  -- Display-only fields per type. No query reads inside it.
  meta TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  deleted_at INTEGER,
  CONSTRAINT item_cover_id_fk FOREIGN KEY (cover_id) REFERENCES media (id),
  CONSTRAINT item_id_check
    CHECK (length(id) = 12 AND id NOT GLOB '*[^a-z0-9]*'),
  CONSTRAINT item_title_check CHECK (length(title) > 0),
  CONSTRAINT item_score_check CHECK (score BETWEEN 1 AND 10),
  CONSTRAINT item_meta_check CHECK (json_valid(meta)),
  CONSTRAINT item_source_check CHECK ((source IS NULL) = (external_id IS NULL))
)
STRICT;

-- One live entry per outside work. A deleted work can be added again.
CREATE UNIQUE INDEX item_source_external_id_uidx ON item (source, external_id)
WHERE deleted_at IS NULL AND source IS NOT NULL;

-- The admin list reads live entries, newest change first.
CREATE INDEX item_updated_at_idx ON item (updated_at DESC, id DESC)
WHERE deleted_at IS NULL;

-- One viewing, reading, or playthrough. Dates are partial: 2025, 2025-10, or
-- 2025-10-03. The application checks that the month and the day exist.
CREATE TABLE item_experience (
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT NOT NULL,
  started_on TEXT,
  finished_on TEXT,
  city TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  CONSTRAINT item_experience_item_id_fk
    FOREIGN KEY (item_id) REFERENCES item (id)
      ON DELETE CASCADE,
  CONSTRAINT item_experience_started_on_check
    CHECK (
      started_on GLOB '[0-9][0-9][0-9][0-9]'
      OR started_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
      OR started_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    ),
  CONSTRAINT item_experience_finished_on_check
    CHECK (
      finished_on GLOB '[0-9][0-9][0-9][0-9]'
      OR finished_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
      OR finished_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    ),
  -- Compared at the shorter precision: 2025-10 to 2025 is in order.
  CONSTRAINT item_experience_order_check
    CHECK (
      substr(finished_on, 1, length(started_on)) >= substr(
        started_on,
        1,
        length(finished_on)
      )
    )
)
STRICT;

CREATE INDEX item_experience_item_id_idx ON item_experience (item_id);

-- Values to filter by: TAG, COUNTRY, GENRE.
CREATE TABLE item_facet (
  item_id TEXT NOT NULL,
  facet TEXT NOT NULL,
  value TEXT NOT NULL,
  position INTEGER NOT NULL,
  CONSTRAINT item_facet_pk PRIMARY KEY (item_id, facet, value),
  CONSTRAINT item_facet_item_id_fk
    FOREIGN KEY (item_id) REFERENCES item (id)
      ON DELETE CASCADE,
  CONSTRAINT item_facet_value_check CHECK (length(value) > 0),
  CONSTRAINT item_facet_position_check CHECK (position >= 0)
)
STRICT;

-- The tag suggestions read one facet across all entries.
CREATE INDEX item_facet_facet_value_idx ON item_facet (facet, value);
