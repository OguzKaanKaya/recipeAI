-- The 8 test recipes (r001-r008) are no longer used.
DELETE FROM recipes WHERE id ~ '^r00[1-8]$';

-- Nutrition values are per serving; ingredients are for the whole recipe.
ALTER TABLE recipes
  ADD COLUMN servings      integer NOT NULL CHECK (servings > 0),
  ADD COLUMN cuisine       text NOT NULL,
  ADD COLUMN original_name text,
  ADD COLUMN source        text NOT NULL,
  ADD COLUMN source_url    text;

-- Allergens and other notable contents, such as 'gluten', 'dairy' or 'alcohol'.
CREATE TABLE recipe_contains (
  recipe_id text NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  item      text NOT NULL,
  PRIMARY KEY (recipe_id, item)
);
