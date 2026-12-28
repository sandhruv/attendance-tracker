# Android setup

## Toolchain used by the scaffold

Generated with React Native Community CLI and React Native `0.89.1`, React `19.3.0`, Node `24.14.1`, JDK `17.0.20`, Gradle wrapper `9.4.1`, Kotlin `2.3.21`, compile/target SDK `36`, min SDK `24`, and Android Build Tools `36.0.0`. Keep the generated versions paired; change them only after checking React Native's Android compatibility matrix.

Install Android Studio, Android SDK Platform 36, Build Tools 36.0.0, Platform Tools, an Android 36 emulator image, and the matching NDK only if the Gradle build requests it. Set `ANDROID_HOME` to the SDK root and add `platform-tools` to `PATH`. Use JDK 17.

In this environment, `ANDROID_HOME` points to `C:\Users\sanka\AppData\Local\Android\Sdk`, but that directory does not currently exist. Therefore no Gradle Android assembly can be verified here until the SDK is installed.

## API URL

The app defaults to the deployed HTTPS API `https://attendance-tracker-afxg.onrender.com/api/v1`, which works on physical devices. For local Android emulator development, override it with `http://10.0.2.2:8000/api/v1`. For a physical device using a local API, use the developer machine's reachable LAN address and allow the API port through the local firewall.

Override the URL with a Gradle property:

```powershell
cd E:\AttendTrack\mobile\android
.\gradlew.bat assembleDebug -PATTENDTRACK_API_URL=https://api.example.com/api/v1
```

Cleartext HTTP is allowed by the generated manifest placeholder only when the configured URL begins with `http://`; use that only for local development.

## Permissions and tracking

The app asks for fine location, Android 13+ notifications, and background location when the employee initiates check-in. Android may require the user to finish background access in Settings. Tracking starts from the visible check-in action, uses a location-typed foreground service and persistent notification, and stops after server-confirmed check-out. Recheck permissions after denial/revocation. Android may defer updates and can terminate services under platform/battery policies.

The service captures fused location points approximately every five minutes and after sufficient movement; actual delivery is OS-controlled. Accuracy/mock checks are integrity signals, not proof against rooted/compromised devices.

## Google Maps

Create a restricted Google Maps Android API key with Maps SDK for Android enabled and billing configured. Restrict key usage to the package `com.attendtrack.mobile` and release/debug signing certificate SHA-1 fingerprints. Supply the key as a local Gradle property/environment variable `GOOGLE_MAPS_API_KEY` (or `-PGOOGLE_MAPS_API_KEY=...`) before building. Do not commit the key. Map functionality should be validated on a device with a key.

## Run and troubleshoot

```powershell
cd E:\AttendTrack\mobile
npm install
npm start
# In a second terminal:
npm run android
```

The release JS bundle is produced by the React Native Gradle plugin; Metro is development-only. If Gradle reports an SDK or build-tools license error, install the exact SDK component in Android Studio and accept its license. Check that the backend is reachable from the emulator/device, that the selected API URL matches the environment, that permissions are granted, and that Google Play Services location is present on the test device.
