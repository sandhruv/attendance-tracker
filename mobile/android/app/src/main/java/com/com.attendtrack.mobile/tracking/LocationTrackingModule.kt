package com.attendtrack.mobile.tracking

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build
import androidx.core.content.ContextCompat
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.attendtrack.mobile.BuildConfig
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableArray
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import java.time.Instant

class LocationTrackingModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {
  override fun getName() = "LocationTracking"

  override fun getConstants(): MutableMap<String, Any> =
    mutableMapOf("apiBaseUrl" to BuildConfig.ATTENDTRACK_API_URL)

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by NativeEventEmitter.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by NativeEventEmitter.
  }

  @ReactMethod
  fun startTracking(sessionId: String, promise: Promise) {
    if (sessionId.isBlank()) {
      promise.reject("INVALID_SESSION", "A confirmed session ID is required.")
      return
    }
    if (!hasLocationPermission()) {
      promise.reject("PERMISSION_REQUIRED", "Allow location access before starting shift tracking.")
      return
    }
    try {
      val intent = Intent(context, LocationForegroundService::class.java)
        .putExtra(LocationForegroundService.EXTRA_SESSION_ID, sessionId)
      ContextCompat.startForegroundService(context, intent)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("TRACKING_START_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun stopTracking(promise: Promise) {
    try {
      val intent = Intent(context, LocationForegroundService::class.java)
        .setAction(LocationForegroundService.ACTION_STOP)
      context.startService(intent)
      context.getSharedPreferences(LocationForegroundService.PREFERENCES, 0)
        .edit()
        .putBoolean(LocationForegroundService.KEY_TRACKING_REQUESTED, false)
        .apply()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("TRACKING_STOP_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun isTracking(promise: Promise) {
    val requested = context.getSharedPreferences(LocationForegroundService.PREFERENCES, 0)
      .getBoolean(LocationForegroundService.KEY_TRACKING_REQUESTED, false)
    promise.resolve(requested && LocationForegroundService.serviceRunning)
  }

  @ReactMethod
  fun getCurrentLocation(promise: Promise) {
    if (!hasLocationPermission()) {
      promise.reject("PERMISSION_REQUIRED", "Location permission is not granted.")
      return
    }
    val locationManager = context.getSystemService(LocationManager::class.java)
    if (!locationManager.isLocationEnabled) {
      promise.reject("LOCATION_DISABLED", "Turn on device location services and try again.")
      return
    }
    val cancellation = CancellationTokenSource()
    LocationServices.getFusedLocationProviderClient(context)
      .getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, cancellation.token)
      .addOnSuccessListener { location ->
        if (location == null) {
          promise.reject("LOCATION_UNAVAILABLE", "A current GPS fix is not available yet. Try again outdoors.")
          return@addOnSuccessListener
        }
        val result = Arguments.createMap().apply {
          putDouble("latitude", location.latitude)
          putDouble("longitude", location.longitude)
          if (location.hasAccuracy()) putDouble("accuracy", location.accuracy.toDouble()) else putNull("accuracy")
          if (location.hasAltitude()) putDouble("altitude", location.altitude) else putNull("altitude")
          if (location.hasSpeed()) putDouble("speed", location.speed.toDouble()) else putNull("speed")
          if (location.hasBearing()) putDouble("bearing", location.bearing.toDouble()) else putNull("bearing")
          putString("timestamp", Instant.ofEpochMilli(location.time).toString())
          putBoolean("isMocked", androidx.core.location.LocationCompat.isMock(location))
          putString("provider", location.provider ?: "fused")
        }
        promise.resolve(result)
      }
      .addOnFailureListener { error ->
        promise.reject("LOCATION_UNAVAILABLE", error.message, error)
      }
  }

  @ReactMethod
  fun getPendingLocationCount(promise: Promise) {
    try {
      promise.resolve(LocationRepository(context).use { it.pendingCount() })
    } catch (error: Exception) {
      promise.reject("QUEUE_READ_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun getLastLocation(promise: Promise) {
    try {
      val repository = LocationRepository(context)
      val event = repository.latest()
      repository.close()
      if (event == null) {
        promise.resolve(null)
        return
      }
      promise.resolve(Arguments.createMap().apply {
        putString("client_event_id", event.clientEventId)
        putString("sessionId", event.sessionId)
        putString("eventType", event.eventType)
        putDouble("latitude", event.latitude)
        putDouble("longitude", event.longitude)
        if (event.accuracy != null) putDouble("accuracy", event.accuracy) else putNull("accuracy")
        if (event.altitude != null) putDouble("altitude", event.altitude) else putNull("altitude")
        if (event.speed != null) putDouble("speed", event.speed) else putNull("speed")
        if (event.bearing != null) putDouble("bearing", event.bearing) else putNull("bearing")
        putString("timestamp", event.timestamp)
        putBoolean("isMocked", event.isMocked)
        putString("provider", event.provider)
      })
    } catch (error: Exception) {
      promise.reject("LOCATION_READ_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun getTrackingStatus(promise: Promise) {
    val manager = context.getSystemService(android.location.LocationManager::class.java)
    val result = Arguments.createMap().apply {
      putBoolean("fineLocation", ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED)
      putBoolean("coarseLocation", ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED)
      putBoolean("backgroundLocation", Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED)
      putBoolean("notifications", Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
      putBoolean("locationServicesEnabled", manager.isLocationEnabled)
      putBoolean("foregroundService", LocationForegroundService.serviceRunning)
    }
    promise.resolve(result)
  }

  @ReactMethod
  fun getPendingLocations(promise: Promise) {
    try {
      val repository = LocationRepository(context)
      val records = repository.pending(100)
      repository.close()
      val result: WritableArray = Arguments.createArray()
      records.forEach { event ->
        result.pushMap(Arguments.createMap().apply {
          putString("client_event_id", event.clientEventId)
          putString("sessionId", event.sessionId)
          putDouble("latitude", event.latitude)
          putDouble("longitude", event.longitude)
          if (event.accuracy != null) putDouble("accuracy", event.accuracy) else putNull("accuracy")
          if (event.altitude != null) putDouble("altitude", event.altitude) else putNull("altitude")
          if (event.speed != null) putDouble("speed", event.speed) else putNull("speed")
          if (event.bearing != null) putDouble("bearing", event.bearing) else putNull("bearing")
          putString("timestamp", event.timestamp)
          putBoolean("isMocked", event.isMocked)
          putString("provider", event.provider)
          putString("eventType", event.eventType)
        })
      }
      promise.resolve(result)
    } catch (error: Exception) {
      promise.reject("QUEUE_READ_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun markLocationsSynced(eventIds: ReadableArray, promise: Promise) {
    try {
      val ids = (0 until eventIds.size()).mapNotNull { eventIds.getString(it) }
      val repository = LocationRepository(context)
      repository.markSynced(ids)
      repository.close()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("QUEUE_UPDATE_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun syncPendingLocations(promise: Promise) {
    try {
      LocationSyncScheduler.enqueue(context)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("SYNC_SCHEDULE_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun setSyncCredentials(accessToken: String, apiBaseUrl: String, promise: Promise) {
    try {
      securePreferences().edit()
        .putString(SyncWorker.KEY_ACCESS_TOKEN, accessToken)
        .putString(SyncWorker.KEY_API_BASE_URL, apiBaseUrl)
        .apply()
      LocationSyncScheduler.enqueue(context)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("SYNC_CREDENTIALS_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun clearSyncCredentials(promise: Promise) {
    try {
      securePreferences().edit().clear().apply()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("SYNC_CREDENTIALS_FAILED", error.message, error)
    }
  }

  private fun hasLocationPermission(): Boolean {
    val fine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
    val coarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
    return fine || coarse
  }

  private fun securePreferences() = EncryptedSharedPreferences.create(
    context,
    SyncWorker.PREFS_NAME,
    MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
  )
}
