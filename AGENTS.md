# AGENTS.md — RecipeAI

This is the project's single technical document. If it conflicts with the code, **the code is right**; fix this file.
Update the relevant section whenever you change behavior, architecture, or versions. Don't keep a history log here; git does that.

## 1. Purpose

A mobile app (iOS and Android) with a Turkish interface:

- **Recipes (Tarifler):** Shows recipes from a local database in four widgets: Popüler (Popular), Favoriler (Favorites), Sana Özel (For You), Hızlı Tarifler (Quick Recipes).
- **Home (Ana Sayfa):** The user types ingredients or a request, picks filters, and gets 3 recipe suggestions from Gemini.
- **Calorie analysis:** The user takes a photo or picks one from the gallery; Gemini returns a calorie and macro estimate.
- **Settings (Ayarlar):** An empty placeholder for now ("Yakında...").
- There are no user accounts and no cloud sync. The app does not use the backend in `server/` yet (section 9).

## 2. Technology and versions

Source: `package.json`

| Area | Package | Version |
|---|---|---|
| Framework | expo / react-native / react | ^58.0.0 / 0.88.2 / 19.3.0 |
| Language | typescript (`strict`) | ~6.0.3 |
| Navigation | expo-router (file-based) | ~58.1.2 |
| Animation | react-native-reanimated / react-native-worklets | 4.7.1 / 0.13.3 |
| Gestures | react-native-gesture-handler | ~3.3.0 |
| State / persistence | zustand / @react-native-async-storage/async-storage | ^5.0.12 / 2.2.0 |
| Database / files / assets | expo-sqlite / expo-file-system / expo-asset | ~58.0.20 / ~58.0.18 / ~58.0.21 |
| Camera and gallery | expo-image-picker | ~58.0.10 |
| Blur / haptics | expo-blur / expo-haptics | ~58.0.7 / ~58.0.8 |
| Icons | @expo/vector-icons | ^15.0.3 |
| Fonts | @expo-google-fonts/playfair-display, dm-sans | ^0.2.3 |

- AI: Gemini `gemini-2.5-flash`, called with plain `fetch`. No SDK. Google now routes this model to `gemini-3.5-flash-lite`.
- ESLint and automated tests are not set up.

## 3. Folder structure

| Path | Contents |
|---|---|
| `app/` | Root layout (`_layout.tsx`): fonts, splash screen, providers |
| `app/(tabs)/` | Tab layout and three screens: `recipes`, `index` (Home), `settings` |
| `components/home/` | Filters, AI search box, camera, loading screen, calorie result card |
| `components/calorie/` | Calorie counter, macro breakdown bars, macro cards |
| `components/recipes/` | Widget card, list and detail overlays, list row, favorite button |
| `components/navigation/` | Custom floating tab bar |
| `components/shared/` | `AnimatedPressable` and `GlassContainer` |
| `constants/` | Color, spacing/radius, typography, and shadow constants |
| `services/` | Gemini and camera services |
| `services/db/` | SQLite setup (`database.ts`) and all recipe queries (`recipeRepository.ts`) |
| `store/` | Zustand stores: favorites, calories, filters |
| `hooks/` | `useFavorites`: access layer for the favorites store |
| `types/` | `Recipe`, `LLMResponse`, `CalorieResult`, and shared types |
| `data/` | The bundled `recipes.db` (generated; don't edit). `data/full/` holds the source data and images and is not in git |
| `recipesai_db/` | The old 8-recipe test database; no longer used |
| `assets/` | README screenshots; not used by the app |
| `server/` | Recipe API (section 9); has its own `package.json` and is excluded from the root `tsconfig.json` |

## 4. Data flow

### SQLite (recipes)
1. `services/db/database.ts` copies `data/recipes.db` to `SQLite/recipes-<file hash>.db` and deletes older copies, so an app update installs new recipes by itself.
2. If the database can't be opened or `schema_meta` has no `version` row, `getDatabase` logs the error and rejects. The next call tries again.
3. The connection is a singleton; later calls get the same result.
4. Screens only call functions from `services/db/recipeRepository.ts`.
5. Tags, ingredients, and steps are added with three parallel `IN` queries (no N+1).

Tables: `recipes`, `cuisines`, `recipe_tags`, `recipe_contains` (allergens), `recipe_ingredients`, `recipe_steps`, `schema_meta`, `recipes_fts` (FTS5). Contents: 562 recipes from TheMealDB (561 `yemek`, 1 `icecek`). Nutrition values are **per serving**; ingredients are for the whole recipe.

Widget sources (`app/(tabs)/recipes.tsx`):
- **Popüler:** `getPopularRecipes(20)`; `popularity` is 0 for every recipe, so this is ID order for now
- **Sana Özel:** `getRandomRecipes(5)`; random, not personalized
- **Hızlı Tarifler:** `getQuickRecipes(20, 20)`; the 20 quickest recipes that take 20 minutes or less
- **Favoriler:** `getRecipesByIds(favorites)` combined with `savedAiRecipes`; IDs that no longer exist are skipped

### Errors
There is no mock data. Repository calls reject on any database error; `recipes.tsx` then shows a message with "Tekrar dene", and empty lists show the error. Saved AI recipes stay visible.
`searchRecipes` tries `LIKE` if FTS5 fails. Gemini errors are thrown as messages.

### Zustand and AsyncStorage
| Store | Contents | Persistent? |
|---|---|---|
| `store/favoritesStore.ts` | `favorites` (IDs of database recipes), `savedAiRecipes` (full AI recipes) | Yes, AsyncStorage key `favorites-storage` |
| `store/calorieStore.ts` | Analysis result, loading and error state | No |
| `store/filterStore.ts` | Selected filter labels | No |

### Gemini (`services/geminiService.ts`)
- **Recipe suggestions:** `RecipeSearchBox` → `suggestRecipes(text, filters)`. Filter labels go into the prompt as they are; they are not used in database queries.
- **Calories:** `CameraCapture` → `cameraService` (base64) → `calorieStore.analyzeImage` → `analyzeFood`.
- `extractJson` pulls the JSON out of the response, and missing fields get default values.
- Suggestion IDs have the form `ai_<timestamp>_<index>` and do not collide between searches.
- The key is the `EXPO_PUBLIC_GEMINI_API_KEY` variable in `.env`.

## 5. Setup and commands

Requirements: Node.js 22.13+ (22.x), 24.3+ (24.x), or 26+; Expo Go with SDK 58 support, or a development build; macOS and Xcode for local iOS builds.

| Command | Purpose |
|---|---|
| `npm install` | Installs dependencies |
| `npx expo start --clear` | Starts the dev server with a clean cache |
| `npm run android` / `npm run ios` | Runs a local native build |
| `npx tsc --noEmit` | Type check |
| `npx expo-doctor@latest` | Checks dependencies and configuration |
| `npx expo install <package>` | Adds an SDK-compatible package |

- Create a `.env` file in the project root with `EXPO_PUBLIC_GEMINI_API_KEY=...`. It is not committed to git.
- `android/` and `ios/` are generated and not committed. Change native settings through `app.json`.
- `overrides.react-dom` in `package.json` prevents an npm React version conflict; don't remove it.
- If npm reports `ERESOLVE` during an SDK upgrade, delete `node_modules` and `package-lock.json`, then run `npm install`. Don't use `--legacy-peer-deps`.

### Updating the database
1. Run `npm run build:db -- ../data/full/recipeAI-tarifler/recipes-world.db` in the project root (needs Node 24 and `npm install` in `server/`). It validates the data, applies `server/src/corrections.ts`, and rewrites `data/recipes.db`.
2. The `db` asset extension in `metro.config.js` is required for bundling the file.
3. **Don't commit `data/recipes.db` without the user's approval:** it contains TheMealDB data and the repository is public. Git still has the old 8-recipe file.

## 6. Coding rules

Existing code has some exceptions. These rules apply to new and changed code; don't do bulk refactors just to satisfy them.

### General
- Make the smallest change that works. Don't change behavior or design unless asked.
- Interface text and errors shown to the user are in Turkish.
- `npx tsc --noEmit` must pass when you finish.
### TypeScript and React
- Each component has its own file, with a `Props` interface and `StyleSheet.create` at the end of the file.
- Wrap list items in `React.memo`, and give every `React.memo` component a `displayName`.
- Use `useCallback` for event handlers, with complete dependency lists.
- Don't use `any`. Add short JSDoc to complex functions.
- Keep the existing relative import style. The `@/` alias is defined but not used.
### Styling
- Color, spacing, radius, font, and shadow values come from `constants/`.
- Don't write fixed styles inline; only data-driven values (such as a recipe's color) may be inline.
- Import `SafeAreaView` from `react-native-safe-area-context`, not from `react-native`.
### Data
- Components don't access `database.ts` directly; they use the repository.
- Bind SQL values with `?`; never build SQL by joining strings. Don't run single-row queries in a loop.
- Access favorites through `hooks/useFavorites.ts`.
- `Recipe` represents both database and Gemini recipes. When adding a field, update both sources together.
- Catch service errors and show them on screen. Never write keys in code.
### Accessibility
- Every touchable element has a Turkish `accessibilityLabel` and an `accessibilityRole`.
- Report selected or active state with `accessibilityState`. Use `accessibilityViewIsModal` on modals.

## 7. Architecture and design decisions to keep

### Overlay structure
- `RecipeDetailOverlay` is rendered **inside the list `<Modal>`** in `ExpandedOverlay`.
- Don't make it a sibling of the Modal (fragment) or move it to `app/(tabs)/recipes.tsx`; the detail view ends up behind the list.
- The `selectedRecipe` state stays inside `ExpandedOverlay`. Don't expose an `onRecipePress` prop.
- `RecipeSearchBox` also opens `RecipeDetailOverlay` for AI suggestions. Don't write a second detail component.
- The detail view renders nothing when `recipe` is `null`; keep that guard.
- An open overlay updates when its list changes. Don't remove the syncing `useEffect` in `recipes.tsx`.

### Other decisions
- The tab order is fixed: Tarifler, Ana Sayfa, Ayarlar.
- The tab bar uses the types from `expo-router/js-tabs` and the `emitter` / `navigateToTab` props. Don't add `@react-navigation/*`.
- Android uses a semi-transparent background instead of blur (`GlassContainer`), for performance.
- AI recipes are stored as full objects because they don't exist in the database.
- The filter color changes with `withTiming`. `withSpring` overshoots and makes the color flash.
- The close and heart buttons in the detail header are stacked vertically; side by side, they cut off the "Yağ" (fat) value. Macros are rounded there for the same reason.
- There is no "Makrolar" (Macros) heading above the macro cards. The name of the analyzed food is shown in full, never truncated.
- The camera or gallery opens 350 ms after the bottom sheet starts closing, so the Modal can finish closing.
- `database.ts` uses `expo-file-system/legacy` for `documentDirectory` and always passes that folder to `expo-sqlite`; in Expo Go the default folder is different and an empty database would open.
- Visual language: warm cream background, serif headings (Playfair Display), DM Sans body text, glass-effect cards.

### Animation constants
Don't change these without an explicit request.

| Animation | Value | File |
|---|---|---|
| Overlay spring | mass 0.7, damping 18, stiffness 180 | both overlays |
| Overlay backdrop | 300 ms, ease-out quad | both overlays |
| Overlay content | translateY 60→0, 50 ms delay | both overlays |
| List stagger | 150 ms + 50 ms per item | both overlays |
| Swipe to close | translationY > 100 or velocityY > 500 | both overlays |
| Overlay close | 200 ms | both overlays |
| Favorite heart | 1→1.4→1; mass 0.3, damping 8 | `FavoriteButton`, `RecipeDetailOverlay` |
| Press effect | 0.96 scale; mass 0.3, damping 10, stiffness 300 | `AnimatedPressable` |
| Active tab | 1.15 scale, 4 px dot | `CustomBottomTab` |
| Filter color | 200 ms | `FilterChip` |
| Bottom sheet | mass 0.6, damping 18, stiffness 200; closes in 220 ms | `CameraCapture` |
| Calorie counter | 800 ms, ease-out cubic | `TotalCaloriesHeader` |
| Breakdown bars | 800 ms cubic; 100 ms + 150 ms per row | `CalorieBreakdownList` |
| Macro cards | mass 0.5, damping 12, stiffness 200; 100 ms per card | `NutrientCard` |

## 8. Known issues (in priority order)

Priority: 1–3 high, 4–7 medium, 8–13 low.

1. **The Gemini key can be extracted from the app.** `EXPO_PUBLIC_` variables are bundled into it. Move the calls to a server before release (planned, section 9). → `services/geminiService.ts`
2. **TheMealDB terms before release.** Publishing in an app store requires a paid membership, and the source must be credited in the app. Storing the data on our own server is not mentioned in their terms; ask them in writing.
3. **Calorie analysis errors are not shown.** The error is written to the store, but no screen reads it. → `store/calorieStore.ts`, `components/home/CameraCapture.tsx`
4. **Swiping down doesn't close the overlays on Android** (seen on an emulator); the X button works. `PanGestureHandler` is deprecated, and there is no `GestureHandlerRootView` inside the Modals. → `components/recipes/ExpandedOverlay.tsx`, `components/recipes/RecipeDetailOverlay.tsx`
5. **SDK 58 has only been tested in Expo Go on an Android emulator.** Still open: iOS, the camera, and the Android release build (R8 is on by default).
6. **Servings are not shown,** so per-serving calories next to whole-recipe ingredients can mislead. The data is in the database. → `components/recipes/RecipeDetailOverlay.tsx`
7. **No message appears if the AI returns an empty list.** → `components/home/RecipeSearchBox.tsx`
8. **Large widgets show placeholder text:** "Tarif listesi yakında burada...". → `components/recipes/WidgetCard.tsx`
9. **Tab buttons have no accessibility label.** → `components/navigation/CustomBottomTab.tsx`
10. **Raw Gemini responses are logged to the console.** → `services/geminiService.ts`
11. **Three recipes have a single step** (`mealdb-53076`, `mealdb-53236`, `mealdb-53371`), and Şakşuka, Cacık, and Karidesli Tom Yum Çorbası each appear twice.
12. **Unused code:** `types/common.ts`, `clearFilters`, the `initialLayout` prop of `ExpandedOverlay`, the `better-sqlite3` package, and the repository's search, tag, category, single-recipe, all-recipes, and exclusion queries.
13. **Outdated comment:** the import comment in `ExpandedOverlay.tsx` mentions a fragment.

## 9. Planned: Backend (Planlanan: Backend)

**Status: Phases 1 and 2 are done.** The API runs on Railway at `https://recipeai-production-690a6702.up.railway.app` with all 562 recipes and images. **The Phase 3 code is written but not deployed or tried with a real key. Phase 4 is NOT built:** the app still uses local SQLite and calls Gemini directly, as sections 1–8 describe.

### Structure
- Railway (Hobby plan, with a spending limit), in a `server/` folder in this repository. Images are in a private Railway Bucket. **Railway deploys from `main`, not `dev`:** work on `dev`, then open a pull request to `main`; merging it deploys the server.
- Node.js, TypeScript, Hono, Railway Postgres.
- Check the current Railway documentation before each phase. `railway.json` is no longer supported; settings live in the dashboard.
- In `server/`: `npm run dev` (in-memory database with `data/recipes.db`), `npm test`, `npm run typecheck`, `npm run migrate`, `npm run import -- <file.db> [--dry-run]`, `npm run upload-images -- <folder> [--dry-run]`.
### Phase 1 — Plan
- Done: the table schema (`server/migrations/`), endpoint list, and migration plan are approved.
### Phase 2 — API and database
- `GET /recipes`: 20 per page; `page`, `q`, `category`, `tag`, `maxPrepTime`, `sort=popular|quick`. `?ids=` fetches up to 100 recipes in order (for favorites).
- `GET /recipes/:id`, `GET /recipes/random?limit=`, `GET /images/:key` (redirects to a signed Bucket link), `GET /health`.
- The import updates by ID, never changes the source file, and stops if an ID belongs to another recipe. Recipe IDs must not change. Migration 002 deletes the 8 old test recipes.
- `imageUrl` is `null` until `upload-images` has sent that recipe's JPEG to the Bucket. Don't use TheMealDB's own image links.
### Phase 3 — Gemini
- `POST /ai/suggest` (`{ text, filters }` → `LLMResponse`) and `POST /ai/analyze` (`{ image }`, base64 → `{ name, calories, protein, carbs, fat }`). The key lives only on the server (`GEMINI_API_KEY`).
- `gemini.ts` uses the Interactions API with `store: false`. Never log or store the user's text, photo, or IP; IPs are hashed with `IP_HASH_SECRET`. If either variable is missing, only the AI endpoints are off.
- Limits (`limits.ts`, table `ai_usage`), adjustable through Railway variables: 20 requests per hour per IP, 200 per day in total (Turkish time), 10 MB per request. Still to test on Railway: whether a forged `X-Real-IP` gets around the IP limit.
- Use `gemini-3.5-flash-lite`; `gemini-2.5-flash` is retired. The free plan is used for now. **Switch to the paid plan before release:** on the free plan, Google uses submitted content, including photos, to improve its products and people may review it, and the terms don't allow offering the app in the EEA, the UK, or Switzerland.
- The Gemini terms also exclude apps likely to be used by people under 18. Settle the store age rating before release.
### Phase 4 — App
- Load recipes and send AI requests through the API (`EXPO_PUBLIC_API_URL`).
- Load page by page, with loading, error, and empty states.
- Offline: show the last loaded recipes, or the bundled `recipes.db` if there are none.
- Remove `EXPO_PUBLIC_GEMINI_API_KEY`.
### Rules
- Don't break favorites or animations. Favorites stay on the phone for now.
- Never write secrets to the repository; list variables in `server/.env.example`.
- Stop at the end of each phase and write down how to test it and what to do in the Railway dashboard.

## 10. Next steps

1. Deploy and test Phase 3, then build Phase 4. This covers known issue 1.
2. Settle the TheMealDB terms (issue 2), fix issues 3 and 4, and test on iOS and Android devices.
3. Build the real Settings screen: profile, language, notifications.
4. **Decision pending:** a separate `userdata.db` for user interactions (`user_signals` and `recipe_interactions` tables). It is not settled whether this will be built.
5. A signal-based recommendation engine for "Sana Özel"; depends on item 4.
6. UX candidate: users can mistake the widget card for the recipe list; a short recipe preview could be added to the card.
7. Connect search and tag filtering to the interface (API filters come in Phase 2) or remove the unused local queries; add drink recipes.
