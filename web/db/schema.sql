-- StreetBite data on Neon Postgres. Applied once; safe to re-run.
CREATE TABLE IF NOT EXISTS trucks (
  id               text PRIMARY KEY,
  name             text NOT NULL,
  website          text,
  description      text,
  cuisines         text[] NOT NULL DEFAULT '{}',
  phone            text,
  email            text,
  order_url        text,
  socials          jsonb NOT NULL DEFAULT '{}',
  calendar_ids     text[] NOT NULL DEFAULT '{}',
  schedule_image   text,
  -- good to know
  price_range      text,
  payments         text[] NOT NULL DEFAULT '{}',
  catering         jsonb,
  vegan            boolean,
  gluten_free      boolean,
  facts_checked_at timestamptz,
  -- rating
  rating           numeric(2,1),
  review_count     integer,
  rating_source    text,
  google_place_id  text,      -- the only Google field we may store
  usual_spots      jsonb,     -- regular locations from the truck's own site: [{place, address, hours, lat, lon}]
  submitted_by     text,
  created_at       timestamptz,
  updated_at       timestamptz
);

CREATE TABLE IF NOT EXISTS stops (
  id         bigserial PRIMARY KEY,
  truck_id   text NOT NULL REFERENCES trucks(id) ON DELETE CASCADE,
  stop_key   text NOT NULL, -- start|normalized address, same key mergeStops uses
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz,
  place      text,
  address    text,
  lat        double precision,
  lon        double precision,
  source     text,
  source_url text,
  UNIQUE (truck_id, stop_key)
);
CREATE INDEX IF NOT EXISTS stops_starts_at ON stops (starts_at);

CREATE TABLE IF NOT EXISTS menu_items (
  id           bigserial PRIMARY KEY,
  truck_id     text NOT NULL REFERENCES trucks(id) ON DELETE CASCADE,
  position     integer NOT NULL,
  section      text,
  item         text NOT NULL,
  price        text,
  vegan        boolean,
  gluten_free  boolean,
  image        text,
  popular      boolean NOT NULL DEFAULT false,
  popular_from text
);
CREATE INDEX IF NOT EXISTS menu_items_truck ON menu_items (truck_id, position);

CREATE TABLE IF NOT EXISTS photos (
  id        bigserial PRIMARY KEY,
  truck_id  text NOT NULL REFERENCES trucks(id) ON DELETE CASCADE,
  position  integer NOT NULL,
  url       text NOT NULL,
  from_label text,
  caption   text
);
ALTER TABLE photos ADD COLUMN IF NOT EXISTS kind text; -- food, truck, menu, people, place, logo, other (from Claude)
CREATE INDEX IF NOT EXISTS photos_truck ON photos (truck_id, position);

CREATE TABLE IF NOT EXISTS sources (
  id         bigserial PRIMARY KEY,
  truck_id   text NOT NULL REFERENCES trucks(id) ON DELETE CASCADE,
  position   integer NOT NULL,
  label      text,
  field      text,
  url        text,
  checked_at timestamptz
);
CREATE INDEX IF NOT EXISTS sources_truck ON sources (truck_id, position);

CREATE TABLE IF NOT EXISTS geocache (
  query text PRIMARY KEY,
  value jsonb -- null = address not found
);
