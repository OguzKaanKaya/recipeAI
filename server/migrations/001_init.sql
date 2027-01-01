CREATE TABLE recipes (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  description text NOT NULL,
  calories    integer NOT NULL CHECK (calories >= 0),
  prep_time   integer NOT NULL CHECK (prep_time >= 0),
  protein     double precision NOT NULL CHECK (protein >= 0),
  carbs       double precision NOT NULL CHECK (carbs >= 0),
  fat         double precision NOT NULL CHECK (fat >= 0),
  thumbnail   text NOT NULL,
  category    text NOT NULL CHECK (category IN ('yemek', 'icecek')),
  popularity  integer NOT NULL DEFAULT 0,
  image_key   text UNIQUE,
  search_text text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX recipes_popular_idx ON recipes (popularity DESC, id);
CREATE INDEX recipes_quick_idx ON recipes (prep_time, popularity DESC, id);

CREATE TABLE recipe_tags (
  recipe_id text NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  tag       text NOT NULL,
  PRIMARY KEY (recipe_id, tag)
);

CREATE INDEX recipe_tags_tag_idx ON recipe_tags (tag);

CREATE TABLE recipe_ingredients (
  recipe_id text NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  position  integer NOT NULL,
  text      text NOT NULL,
  PRIMARY KEY (recipe_id, position)
);

CREATE TABLE recipe_steps (
  recipe_id text NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  position  integer NOT NULL,
  text      text NOT NULL,
  PRIMARY KEY (recipe_id, position)
);

-- Counters for the AI limits added in Phase 3.
CREATE TABLE ai_usage (
  window_start timestamptz NOT NULL,
  ip_hash      text NOT NULL,
  count        integer NOT NULL DEFAULT 0,
  PRIMARY KEY (window_start, ip_hash)
);
