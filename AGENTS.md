# AGENTS.md — RecipeAI

This is the project's single technical document. If it conflicts with the code, **the code is right**; fix this file.
Update the relevant section whenever you change behavior, architecture, or versions. Don't keep a history log here; git does that.

## 1. Purpose

A mobile app (iOS and Android) with a Turkish interface (English texts are ready but switched off):

- **Recipes (Tarifler):** Shows recipes from our server, or from the phone when it can't be reached, in four widgets: Popüler (Popular), Favoriler (Favorites), Sana Özel (For You), Hızlı Tarifler (Quick Recipes).
- **Home (Ana Sayfa):** The user types ingredients or a request, picks filters, and gets 3 recipe suggestions from Gemini.
- **Calorie analysis:** The user takes a photo or picks one from the gallery; Gemini returns a calorie and macro estimate.
- **Welcome:** Shown once, on first launch. Asks for the user's goal; losing or gaining weight opens a short form that calculates a daily calorie goal, and discovering recipes skips it.
- **Settings (Ayarlar):** Daily calorie goal, food preferences, default servings, privacy, and about pages. Preferences only affect AI suggestions.
- There are no user accounts and no cloud sync. The server is in `server/` (section 9).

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
| Camera and gallery / images | expo-image-picker / expo-image-manipulator, expo-image | ~58.0.10 / ~58.0.16, ~58.0.19 |
| Blur / haptics | expo-blur / expo-haptics | ~58.0.7 / ~58.0.8 |
| Icons | @expo/vector-icons | ^15.0.3 |
| Fonts | @expo-google-fonts/playfair-display, dm-sans | ^0.2.3 |

- AI: Gemini `gemini-3.5-flash-lite`, called only by the server (section 9).
- In the app, ESLint and automated tests are not set up. The server has tests.

## 3. Folder structure

| Path | Contents |
|---|---|
| `app/` | Root layout (`_layout.tsx`): fonts, splash screen, providers |
| `app/(tabs)/` | Tab layout and three screens: `recipes`, `index` (Home), `settings` |
| `components/home/` | Filters, AI search box, camera, loading screen, error box, calorie result card |
| `components/calorie/` | Calorie counter, macro breakdown bars, macro cards |
| `components/recipes/` | Widget card, list and detail overlays, list row, recipe image, favorite button |
| `components/navigation/` | Custom floating tab bar |
| `components/shared/` | `AnimatedPressable` and `GlassContainer` |
| `constants/` | Color, spacing/radius, typography, and shadow constants |
| `services/` | `apiClient` (server requests), `recipeService` (server or phone), `aiService`, `cameraService` |
| `services/db/` | SQLite setup (`database.ts`) and all recipe queries (`recipeRepository.ts`) |
| `store/` | Zustand stores: favorites, calories, filters |
| `hooks/` | `useFavorites`: access layer for the favorites store. `usePagedRecipes`: loads a list page by page |
| `types/` | `Recipe`, `LLMResponse`, `CalorieResult`, and shared types |
| `data/` | The bundled `recipes.db` (generated; don't edit). `data/full/` holds the source data and images and is not in git |
| `recipesai_db/` | The old 8-recipe test database; no longer used |
| `utils/` | `calorieTarget` (daily calorie formula) |
| `assets/` | `brand/` (app icon, splash) and `screens/` (README images) |
| `server/` | Recipe and AI server (section 9); has its own `package.json` and is excluded from the root `tsconfig.json` |

## 4. Data flow

### Recipes (`services/recipeService.ts`)
- Every request goes to the server first. If it can't be reached, fails, or takes longer than 8 seconds, the same request is answered from SQLite, and for 30 seconds the server is not tried again. "Tekrar dene" tries it at once.
- Each result says why the phone was used (`problem`: `offline` or `server`); `recipes.tsx` shows it in the notice box.
- Both sources must return the same order, because a list can switch between them from one page to the next.
- `imageUrl` has the same address in both sources, so photos seen before are found in the image cache offline.

### SQLite (bundled recipes)
1. `services/db/database.ts` copies `data/recipes.db` to `SQLite/recipes-<file hash>.db` and deletes older copies, so an app update installs new recipes by itself.
2. If the database can't be opened or `schema_meta` has no `version` row, `getDatabase` logs the error and rejects. The next call tries again.
3. The connection is a singleton; later calls get the same result.
4. Only `recipeService.ts` calls `services/db/recipeRepository.ts`; screens use `recipeService.ts`.
5. Tags, ingredients, and steps are added with three parallel `IN` queries (no N+1).

Tables: `recipes`, `cuisines`, `recipe_tags`, `recipe_contains` (allergens), `recipe_ingredients`, `recipe_steps`, `schema_meta`, `recipes_fts` (FTS5). Contents: 562 recipes from TheMealDB (561 `yemek`, 1 `icecek`). Nutrition values are **per serving**; ingredients are for the whole recipe.

Widget sources (`app/(tabs)/recipes.tsx`):
- **Popüler:** all recipes, 20 per page; `popularity` is 0 for every recipe, so this is ID order for now
- **Sana Özel:** 5 random recipes; not personalized
- **Hızlı Tarifler:** all recipes that take 20 minutes or less, quickest first, 20 per page
- **Favoriler:** `getRecipesByIds` (100 IDs per request) combined with `savedAiRecipes`; only missing recipes are loaded. IDs that are not found are skipped, but never removed from the store

### Errors
There is no mock data. If the phone's database fails too, `recipes.tsx` shows a message with "Tekrar dene", and empty lists show the error. Saved AI recipes stay visible.
AI errors appear in `ErrorMessage` on the home screen. The server's own Turkish message is shown when there is one.

### Zustand and AsyncStorage
| Store | Contents | Persistent? |
|---|---|---|
| `store/favoritesStore.ts` | `favorites` (IDs of database recipes), `savedAiRecipes` (full AI recipes) | Yes, AsyncStorage key `favorites-storage` |
| `store/calorieStore.ts` | Analysis result, loading and error state | No |
| `store/filterStore.ts` | Selected filter IDs | No |
| `store/settingsStore.ts` | Language, servings, food preferences, goal, body details, `onboarded` | Yes, AsyncStorage key `settings-storage` |

### AI (`services/aiService.ts`)
- **Recipe suggestions:** `RecipeSearchBox` → `suggestRecipes(text, filters)` → `POST /ai/suggest`. Filters are sent as their Turkish labels, with the food preferences and servings from `settingsStore`; neither is used in database queries. Keep the allergy warning under the suggestions.
- **Calories:** `CameraCapture` → `cameraService` (JPEG, longest side 1024 px, base64) → `calorieStore.analyzeImage` → `analyzeFood` → `POST /ai/analyze`.
- The app waits up to 60 seconds. Suggestion IDs have the form `ai_<timestamp>_<index>` and do not collide between searches.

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

- Create a `.env` file in the project root with `EXPO_PUBLIC_API_URL=<server address>` (section 9). It is not committed to git. `EXPO_PUBLIC_` values are readable in the app; never put a key there.
- `android/` and `ios/` are generated and not committed. Change native settings through `app.json`.
- `overrides.react-dom` in `package.json` prevents an npm React version conflict; don't remove it.
- If npm reports `ERESOLVE` during an SDK upgrade, delete `node_modules` and `package-lock.json`, then run `npm install`. Don't use `--legacy-peer-deps`.

### Updating the database
1. Run `npm run build:db -- ../data/full/recipeAI-tarifler/recipes-world.db` in the project root (needs Node 24 and `npm install` in `server/`). It validates the data, applies `server/src/corrections.ts`, and rewrites `data/recipes.db`.
2. The `db` asset extension in `metro.config.js` is required for bundling the file.
3. The 562-recipe file is in git: the project owner confirmed on 2027-01-02 that permission for the TheMealDB data is settled. Commit a new version only with the user's approval.

## 6. Coding rules

Existing code has some exceptions. These rules apply to new and changed code; don't do bulk refactors just to satisfy them.

### General
- Make the smallest change that works. Don't change behavior or design unless asked.
- Interface text and errors live in `constants/strings.ts`, in Turkish and English. Use `useStrings()` in components and `getStrings()` elsewhere.
- The app is Turkish only for now, even if a phone has `en` saved. `LANGUAGE_SELECTION_ENABLED` in `constants/strings.ts` turns English and the language option back on; keep adding both languages.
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
- Components load recipes through `recipeService.ts`, not through the repository or `database.ts`.
- Bind SQL values with `?`; never build SQL by joining strings. Don't run single-row queries in a loop.
- Access favorites through `hooks/useFavorites.ts`.
- `Recipe` represents server, bundled, and AI recipes. When adding a field, update all sources together.
- Catch service errors and show them on screen. Never write keys in code.
### Accessibility
- Every touchable element has a translated `accessibilityLabel` and an `accessibilityRole`.
- Report selected or active state with `accessibilityState`. Use `accessibilityViewIsModal` on modals.

## 7. Architecture and design decisions to keep

### Overlay structure
- `RecipeDetailOverlay` is rendered **inside the list `<Modal>`** in `ExpandedOverlay`.
- Don't make it a sibling of the Modal (fragment) or move it to `app/(tabs)/recipes.tsx`; the detail view ends up behind the list.
- The `selectedRecipe` state stays inside `ExpandedOverlay`. Don't expose an `onRecipePress` prop.
- `RecipeSearchBox` also opens `RecipeDetailOverlay` for AI suggestions. Don't write a second detail component.
- The detail view renders nothing when `recipe` is `null`; keep that guard.
- The list is a `FlatList`. Only the first 20 rows are staggered, and only once; rows that scroll back into view must not animate again.
- An open overlay updates when its list changes. Don't remove the syncing `useEffect` in `recipes.tsx`.

### Other decisions
- `app/_layout.tsx` waits for the saved settings, then opens `welcome` or the tabs with `Stack.Protected`. Add new root screens inside the `onboarded` group.
- The calorie goal (`utils/calorieTarget.ts`) uses Mifflin-St Jeor: 15% below need to lose, 10% above to gain. Keep the limits: no goal under 18, no deficit when underweight (BMI < 18.5), and a minimum of 1200/1500 kcal.
- Body details stay on the phone and are not sent to the server or Gemini. Update the privacy text (`privacy` in `strings.ts`) when the data flow changes. The app does not track meals; users subtract calories themselves.
- The tab order is fixed: Tarifler, Ana Sayfa, Ayarlar.
- The tab bar uses the types from `expo-router/js-tabs` and the `emitter` / `navigateToTab` props. Don't add `@react-navigation/*`.
- Android uses a semi-transparent background instead of blur (`GlassContainer`), for performance.
- AI recipes are stored as full objects because they don't exist in the database.
- The filter color changes with `withTiming`. `withSpring` overshoots and makes the color flash.
- The recipe detail is full screen: photo on top with the close and heart buttons over it, macros in their own green strip.
- `RecipeImage` shows an icon on a beige background for AI recipes and photos that can't be loaded. `servings` is optional and hidden when missing.
- Recipes with a `mealdb-` ID show a TheMealDB source line in the detail view. Attribution is required; don't remove it.
- Error colors stay red and are not part of the green palette.
- There is no "Makrolar" (Macros) heading above the macro cards. The name of the analyzed food is shown in full, never truncated.
- The camera or gallery opens 350 ms after the bottom sheet starts closing, so the Modal can finish closing.
- `database.ts` uses `expo-file-system/legacy` for `documentDirectory` and always passes that folder to `expo-sqlite`; in Expo Go the default folder is different and an empty database would open.
- Visual language: dark green (`#12352B`) and plate beige (`#E8DDC7`) on a cream background, serif headings (Playfair Display), DM Sans body text, photo cards. No emoji in the interface.

### Animation constants
Don't change these without an explicit request.

| Animation | Value | File |
|---|---|---|
| Overlay spring | mass 0.7, damping 18, stiffness 180 | both overlays |
| Overlay backdrop | 300 ms, ease-out quad | both overlays |
| Overlay content | translateY 60→0, 50 ms delay | both overlays |
| List stagger | 150 ms + 50 ms per item (list: first 20 rows) | both overlays |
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

Priority: 1 high, 2 medium, 3–7 low.

1. **Swiping down doesn't close the overlays on Android** (seen on an emulator); the X button works. `PanGestureHandler` is deprecated, and there is no `GestureHandlerRootView` inside the Modals. → `components/recipes/ExpandedOverlay.tsx`, `components/recipes/RecipeDetailOverlay.tsx`
2. **SDK 58 has only been tested in Expo Go.** Still open: the Android release build (R8 is on by default) and an iOS build. The green design, settings, and welcome screens work on an Android emulator and on the project owner's phone (platform not recorded), so check the other platform before release.
3. **New photos can take 3–7 seconds after very fast scrolling.** The Bucket needs about 1 second per photo the first time; smaller list images would help.
4. **Three recipes have a single step** (`mealdb-53076`, `mealdb-53236`, `mealdb-53371`), and Şakşuka, Cacık, and Karidesli Tom Yum Çorbası each appear twice.
5. **Unused code:** `types/common.ts`, `clearFilters`, `setAnalyzing` and `setResult` in the calorie store, the `initialLayout` prop of `ExpandedOverlay`, the `better-sqlite3` package, and the repository's search, tag, category, single-recipe, all-recipes, and exclusion queries.
6. **Outdated comment:** the import comment in `ExpandedOverlay.tsx` mentions a fragment.
7. **The large widget shows one recipe but opens the whole list.** → `components/recipes/WidgetCard.tsx`

## 9. Backend

**Status: All four phases are built.** The server runs on Railway at `https://recipeai-production-690a6702.up.railway.app` with all 562 recipes, images, and the AI endpoints, and the app uses it as section 4 describes.

### Structure
- Railway (Hobby plan, with a spending limit), in a `server/` folder in this repository. Images are in a private Railway Bucket. **Railway deploys from `main`, not `dev`:** work on `dev`, then open a pull request to `main`; merging it deploys the server.
- Node.js, TypeScript, Hono, Railway Postgres.
- Check the current Railway documentation before each phase. `railway.json` is no longer supported; settings live in the dashboard.
- In `server/`: `npm run dev` (in-memory database with `data/recipes.db`), `npm test`, `npm run typecheck`, `npm run migrate`, `npm run import -- <file.db> [--dry-run]`, `npm run upload-images -- <folder> [--dry-run]`.
### API and database
- `GET /recipes`: 20 per page; `page`, `q`, `category`, `tag`, `maxPrepTime`, `sort=popular|quick`. `?ids=` fetches up to 100 recipes in order (for favorites).
- `GET /recipes/:id`, `GET /recipes/random?limit=`, `GET /images/:key` (redirects to a signed Bucket link), `GET /health`.
- The import updates by ID, never changes the source file, and stops if an ID belongs to another recipe. Recipe IDs must not change. Migration 002 deletes the 8 old test recipes.
- `imageUrl` is `null` until `upload-images` has sent that recipe's JPEG to the Bucket. Don't use TheMealDB's own image links.
### Gemini
- `POST /ai/suggest` (`{ text, filters }` → `LLMResponse`) and `POST /ai/analyze` (`{ image }`, base64 → `{ name, calories, protein, carbs, fat }`). The key lives only on the server (`GEMINI_API_KEY`).
- `/ai/suggest` also accepts an optional `preferences` object (`preferences.ts`): `servings` 1–12, `diet`, `avoid`, `hideAlcohol`, `lowCalorie`, and `disliked` (up to 20 texts of 40 characters). Unknown fields and options return 400, so a choice is never ignored silently. Only fixed texts go into the instruction; `disliked` is sent as data.
- `gemini.ts` uses the Interactions API with `store: false`. Never log or store the user's text, photo, or IP; IPs are hashed with `IP_HASH_SECRET`. If either variable is missing, only the AI endpoints are off.
- Limits (`limits.ts`, table `ai_usage`), adjustable through Railway variables: 20 requests per hour per IP, 200 per day in total (Turkish time), 10 MB per request. Tested live: forged `X-Real-IP` and `X-Forwarded-For` headers don't get around the IP limit.
- Use `gemini-3.5-flash-lite`; `gemini-2.5-flash` is retired. The free plan is used for now. **Switch to the paid plan before release:** on the free plan, Google uses submitted content, including photos, to improve its products and people may review it, and the terms don't allow offering the app in the EEA, the UK, or Switzerland.
- The Gemini terms also exclude apps likely to be used by people under 18. Settle the store age rating before release.
### Rules
- Older app versions keep calling the server, so don't remove or rename fields and endpoints they use.
- Don't break favorites or animations. Favorites stay on the phone for now.
- Never write secrets to the repository; list variables in `server/.env.example`.

## 10. Next steps

1. Switch Gemini to the paid plan before release (section 9), then remove the free plan section from the privacy text in both languages.
2. Fix issue 1, and test release builds on iOS and Android devices.
3. Extend Settings: feedback address (`constants/links.ts`), food log (optional), reminders, dark theme.
4. **Decision pending:** a separate `userdata.db` for user interactions (`user_signals` and `recipe_interactions` tables). It is not settled whether this will be built.
5. A signal-based recommendation engine for "Sana Özel"; depends on item 4.
6. UX candidate: users can mistake the widget card for the recipe list; a short recipe preview could be added to the card.
7. Connect search and tag filtering to the interface (the API already supports both) or remove the unused local queries; add drink recipes.
