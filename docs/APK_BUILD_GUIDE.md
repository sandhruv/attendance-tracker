# APK build guide

Install the exact compatible Android SDK/Build Tools/NDK requested by the generated React Native 0.89.1 project, JDK 17, Android Studio, and Platform Tools as described in [Android setup](ANDROID_SETUP.md). Install Node dependencies and ensure that backend URL and Maps key are appropriately configured.

Debug APK (Windows):

```powershell
cd E:\AttendTrack\mobile
npm install
cd android
.\gradlew.bat assembleDebug
```

Debug output: `mobile\android\app\build\outputs\apk\debug\app-debug.apk` after a successful build.

Release APK:

1. Generate a private upload key using `keytool -genkeypair` and store it outside the repository.
2. Put signing properties in a local untracked Gradle properties file or CI secret store; never commit passwords or keystores.
3. Change the release `signingConfig` from the generated debug key to the protected release signing configuration in `mobile/android/app/build.gradle`.
4. Run `.\gradlew.bat assembleRelease`.

The current generated release build still uses the debug signing config as scaffold default. It is not suitable for distribution. No release APK path is claimed until Gradle assembly is actually run and verified. Do not use Android release signing credentials in chat or commit them.
