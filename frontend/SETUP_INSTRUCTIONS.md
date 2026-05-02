# Frontend Setup Instructions

This is a complete React Native CLI frontend for the Abuse-Aware Gateway. It incorporates a futuristic, "Neon Precision" design language utilizing Stitch's UI tokens.

## Prerequisites
- Node.js (v18+)
- Java Development Kit (JDK 17+)
- Android Studio (for Android emulator)
- Xcode (for iOS simulator, macOS only)
- CocoaPods (for iOS dependencies, macOS only)

## Installation

1. **Navigate to the frontend folder:**
   ```bash
   cd frontend
   ```

2. **Install JavaScript dependencies:**
   ```bash
   npm install
   ```

3. **Install iOS Dependencies (macOS only):**
   ```bash
   cd ios
   bundle install
   bundle exec pod install
   cd ..
   ```

## Running the Application

Ensure your backend server is running first. Since this is an emulator, the frontend expects the backend at `http://10.0.2.2:3000/api` for Android and `http://localhost:3000/api` for iOS.

**Start the Metro Bundler:**
```bash
npm start
```

**Run on Android:**
Open a new terminal window inside the `frontend` folder and run:
```bash
npm run android
```

**Run on iOS (macOS only):**
Open a new terminal window inside the `frontend` folder and run:
```bash
npm run ios
```

## Features Included
1. **Zustand State Management:** Simple, scalable state handling for authentication (`useAuthStore`), products (`useProductsStore`), and shopping cart (`useCartStore`).
2. **Axios Networking:** Pre-configured `apiClient.js` with base URLs adapting to Android (`10.0.2.2`) or iOS (`localhost`).
3. **React Navigation:** Clean `AppNavigator` logic that handles protected routes natively (users can't see the catalog without logging in).
4. **Stitch "Neon Precision" UI:** Uses the specified premium glassmorphism dark theme with neon green accents and clean layout structures.
