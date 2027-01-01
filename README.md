# RecipeAI

A mobile app for discovering recipes and tracking calorie intake. Browse curated recipe collections, get recipe ideas from Google Gemini by typing your ingredients, and estimate the calories in your food from a photo. The app's interface is in Turkish.

Built with Expo SDK 58 and React Native 0.88.

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="assets/2.jpeg" width="200" alt="Recipes screen"/></td>
    <td align="center"><img src="assets/1.jpeg" width="200" alt="Recipe list overlay"/></td>
    <td align="center"><img src="assets/5.JPG" width="200" alt="Recipe detail overlay"/></td>
  </tr>
  <tr>
    <td align="center">Recipes</td>
    <td align="center">Recipe List</td>
    <td align="center">Recipe Detail</td>
  </tr>
  <tr>
    <td align="center"><img src="assets/3.jpeg" width="200" alt="Home screen"/></td>
    <td align="center"><img src="assets/4.JPG" width="200" alt="AI recipe suggestions"/></td>
    <td align="center"><img src="assets/6.JPG" width="200" alt="Calorie result"/></td>
  </tr>
  <tr>
    <td align="center">Home</td>
    <td align="center">AI Suggestions</td>
    <td align="center">Calorie Result</td>
  </tr>
</table>

---

## Getting Started

**Requirements**

- Node.js 22.13+ (22.x), 24.3+ (24.x), or 26+
- Expo Go with SDK 58 support, a development build, or an iOS/Android simulator
- A Google Gemini API key for recipe suggestions and calorie analysis

**Install dependencies**

```bash
npm install
```

**Add your API key**

Create a `.env` file in the project root:

```
EXPO_PUBLIC_GEMINI_API_KEY=your_key_here
```

`EXPO_PUBLIC_` values are bundled into the app and can be extracted from it. Move the Gemini calls behind a server before a public release.

**Start the development server**

```bash
npx expo start --clear
```

Then press `i` for the iOS simulator, `a` for Android, or scan the QR code with Expo Go.

---

## Folder Structure

```
recipeAI/
├── app/             # Screens and layouts (expo-router)
├── components/      # UI: home, recipes, calorie, navigation, shared
├── constants/       # Colors, spacing, typography, shadows
├── data/            # Bundled SQLite database and fallback recipes
├── hooks/           # useFavorites
├── recipesai_db/    # Source copy of the database
├── services/        # Gemini, camera, and SQLite access (services/db)
├── store/           # Zustand stores: favorites, calories, filters
├── types/           # Shared TypeScript types
└── utils/           # Helpers
```

See [AGENTS.md](AGENTS.md) for architecture, coding rules, and known issues.

---

## Tech Stack

| Category | Library |
|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19.3 |
| Language | TypeScript 6.0 |
| Navigation | expo-router 58 (file-based) |
| Animation | react-native-reanimated 4.7 |
| Gestures | react-native-gesture-handler 3.3 |
| State management | Zustand 5 |
| Database | expo-sqlite |
| Storage | @react-native-async-storage/async-storage |
| AI | Google Gemini 2.5 Flash (REST API) |
| Camera and gallery | expo-image-picker |
| Fonts | Playfair Display, DM Sans (expo-google-fonts) |
| UI effects | expo-blur (glassmorphism) |
| Icons | @expo/vector-icons |

---

## Features

**Recipes screen**

- Four expandable widget cards: Popular, Favorites, For You (a random selection), and Quick Recipes
- Tapping a widget opens an overlay with its recipe list; tapping a recipe opens ingredients, steps, and macros
- Overlays close by swiping down, tapping outside, or using the close button
- Recipes are stored in a bundled SQLite database and work offline
- Favorites, including AI suggestions, persist across sessions

**Home screen**

- Multi-select filter chips (quick, vegan, gluten-free, and more)
- AI search box: type ingredients or a meal idea to get recipe suggestions from Gemini
- Take a photo or pick one from the gallery to get a calorie estimate from Gemini
- Calorie result card with an animated total, macro breakdown bars, and protein, carbs, and fat cards

**Settings screen**

- Placeholder, ready for future profile, language, and notification settings

**General**

- Custom floating bottom tab bar with a glassmorphism effect (semi-transparent background on Android)
- Spring-based animations
- Warm cream color palette with a serif display font

---

## Notes

- Recipe suggestions and calorie analysis need an internet connection and a Gemini API key.
- Calorie and macro values are AI estimates.
- If the local database cannot be opened, the app falls back to built-in sample recipes.

Made by Demokan Turan and Oğuz Kaan Kaya
