# RecipeAI

RecipeAI is a mobile app for iOS and Android. It suggests recipes from the ingredients you have and estimates the calories in a meal from a photo. The interface is in Turkish for now.

## Screens

| Recipes | Recipe list | Recipe detail | Home |
|:---:|:---:|:---:|:---:|
| <img src="assets/screens/recipes.png" width="190" alt="Recipes screen with photo cards"> | <img src="assets/screens/list.png" width="190" alt="Popular recipes list"> | <img src="assets/screens/detail.png" width="190" alt="Recipe detail with photo, macros and ingredients"> | <img src="assets/screens/home.png" width="190" alt="Home screen with filters and search box"> |
| **AI suggestions** | **Calorie result** | **Settings** | **Food preferences** |
| <img src="assets/screens/suggestions.png" width="190" alt="AI recipe suggestions"> | <img src="assets/screens/calories.png" width="190" alt="Calorie result with macro breakdown"> | <img src="assets/screens/settings.png" width="190" alt="Settings screen"> | <img src="assets/screens/preferences.png" width="190" alt="Food preferences screen"> |

## Features

- **Recipes:** popular, quick, random, and favorite recipes with photos; all 562 recipes also work offline
- **AI suggestions:** three recipes based on your ingredients, filters, and food preferences
- **Calorie estimate:** calories and macros from a camera or gallery photo
- **Daily calorie goal:** calculated on the device from a short form, optional
- **Settings:** diet, foods to avoid, and default servings

## Setup

Requirements:

- Node.js 22.13+ (22.x), 24.3+ (24.x), or 26+
- Expo Go with SDK 58 support, a development build, or a simulator
- The recipe server from `server/`, for photos, suggestions, and calorie analysis

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file in the project root:

   ```
   EXPO_PUBLIC_API_URL=https://your-server.example.com
   ```

   `EXPO_PUBLIC_` values can be read from the app, so never put a secret there. The Gemini key belongs only on the server; see `server/.env.example`.

3. Start the app:

   ```bash
   npx expo start --clear
   ```

4. Scan the QR code with your phone, or press `i` for iOS or `a` for Android.

The app icon and splash screen do not appear in Expo Go; they need a development build.

## Tech stack

| Area | Technology |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 |
| Navigation | expo-router |
| State and storage | Zustand, AsyncStorage |
| Local database | expo-sqlite |
| Animation and gestures | Reanimated, Gesture Handler |
| Photos | expo-image, expo-image-picker, expo-image-manipulator |
| AI | Google Gemini, called only by the server |
| Backend | Node.js, Hono, PostgreSQL |

## Project structure

```
app/          Screens and navigation
components/   UI components
constants/    Colors, typography, spacing, and interface texts
data/         Local recipe database
hooks/        Shared React hooks
server/       Recipe and AI server
services/     Server, AI, camera, and database access
store/        App state: favorites, filters, calories, settings
types/        TypeScript types
```

Architecture, coding rules, and known issues are in [AGENTS.md](AGENTS.md).

## Status

- Without internet, recipes come from the bundled database, and only photos seen before are shown.
- Suggestions and calorie analysis need an internet connection.
- Calorie and nutrition values are estimates.

## Credits

Made by Demokan Turan and Oğuz Kaan Kaya.

Recipes and food photos: [TheMealDB](https://www.themealdb.com).
