package com.attendtrack.mobile.tracking

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.location.LocationCompat
import com.attendtrack.mobile.MainActivity
import com.attendtrack.mobile.R
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import java.util.concurrent.TimeUnit
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

class LocationForegroundService : Service() {
  private val fused by lazy { LocationServices.getFusedLocationProviderClient(this) }
  private val repository by lazy { LocationRepository(this) }
  private var sessionId: String? = null
  private var lastCaptured: Location? = null

  private val callback = object : LocationCallback() {
    override fun onLocationResult(result: LocationResult) {
      val activeSession = sessionId ?: return
      result.locations.forEach { location -> saveLocation(activeSession, location) }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    serviceRunning = true
    createNotificationChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      getSharedPreferences(PREFERENCES, MODE_PRIVATE).edit().putBoolean(KEY_TRACKING_REQUESTED, false).apply()
      removeLocationUpdates()
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }
    sessionId = intent?.getStringExtra(EXTRA_SESSION_ID)
      ?: getSharedPreferences(PREFERENCES, MODE_PRIVATE).getString(KEY_SESSION_ID, null)
    if (sessionId.isNullOrBlank()) {
      stopSelf()
      return START_NOT_STICKY
    }
    getSharedPreferences(PREFERENCES, MODE_PRIVATE).edit()
      .putBoolean(KEY_TRACKING_REQUESTED, true)
      .putString(KEY_SESSION_ID, sessionId)
      .apply()
    startForeground(NOTIFICATION_ID, buildNotification())
    requestLocationUpdates()
    return START_STICKY
  }

  override fun onDestroy() {
    removeLocationUpdates()
    serviceRunning = false
    super.onDestroy()
  }

  private fun requestLocationUpdates() {
    val fineGranted = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
    val coarseGranted = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
    if (!fineGranted && !coarseGranted) {
      emit("trackingError", "Location permission was revoked.")
      stopSelf()
      return
    }
    val request = LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, TimeUnit.MINUTES.toMillis(5))
      .setMinUpdateDistanceMeters(100f)
      .setMinUpdateIntervalMillis(TimeUnit.MINUTES.toMillis(1))
      .build()
    try {
      fused.requestLocationUpdates(request, callback, mainLooper)
        .addOnSuccessListener { emit("trackingStarted", null) }
        .addOnFailureListener { error -> emit("trackingError", error.message ?: "Could not start GPS updates.") }
    } catch (error: SecurityException) {
      emit("permissionRequired", error.message ?: "Location permission is required.")
      stopSelf()
    }
  }

  private fun removeLocationUpdates() {
    fused.removeLocationUpdates(callback)
  }

  private fun saveLocation(activeSession: String, location: Location) {
    val previous = lastCaptured
    val distance = previous?.let { distanceMeters(it.latitude, it.longitude, location.latitude, location.longitude) } ?: 0.0
    val eventType = if (distance >= 100.0) "movement" else "periodic_ping"
    val eventId = try {
      repository.insert(
        sessionId = activeSession,
        latitude = location.latitude,
        longitude = location.longitude,
        accuracy = if (location.hasAccuracy()) location.accuracy.toDouble() else null,
        altitude = if (location.hasAltitude()) location.altitude else null,
        speed = if (location.hasSpeed()) location.speed.toDouble() else null,
        bearing = if (location.hasBearing()) location.bearing.toDouble() else null,
        timestamp = java.time.Instant.ofEpochMilli(location.time).toString(),
        isMocked = LocationCompat.isMock(location),
        provider = location.provider ?: "fused",
        eventType = eventType,
      )
    } catch (error: Exception) {
      emit("trackingError", "Could not persist a location event: ${error.message}")
      return
    }
    lastCaptured = location
    val data = android.os.Bundle().apply {
      putString("client_event_id", eventId)
      putString("sessionId", activeSession)
      putString("eventType", eventType)
      putDouble("latitude", location.latitude)
      putDouble("longitude", location.longitude)
      putString("timestamp", java.time.Instant.ofEpochMilli(location.time).toString())
      putBoolean("isMocked", LocationCompat.isMock(location))
    }
    emit("locationCaptured", data)
    LocationSyncScheduler.enqueue(this)
  }

  private fun buildNotification(): Notification {
    val launch = Intent(this, MainActivity::class.java)
    val pendingIntent = PendingIntent.getActivity(
      this,
      0,
      launch,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("Shift Active")
      .setContentText("Location tracking enabled")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(pendingIntent)
      .build()
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(CHANNEL_ID, "Attendance tracking", NotificationManager.IMPORTANCE_LOW)
      getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
  }

  private fun emit(eventName: String, message: String?) {
    val context = applicationContext as? com.facebook.react.ReactApplication ?: return
    val reactContext = context.reactHost?.currentReactContext ?: return
    val payload = if (message == null) null else com.facebook.react.bridge.Arguments.createMap().apply { putString("message", message) }
    reactContext.getJSModule(com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, payload)
  }

  private fun emit(eventName: String, data: android.os.Bundle) {
    val context = applicationContext as? com.facebook.react.ReactApplication ?: return
    val reactContext = context.reactHost?.currentReactContext ?: return
    val map = com.facebook.react.bridge.Arguments.createMap().apply {
      putString("client_event_id", data.getString("client_event_id"))
      putString("sessionId", data.getString("sessionId"))
      putString("eventType", data.getString("eventType"))
      putDouble("latitude", data.getDouble("latitude"))
      putDouble("longitude", data.getDouble("longitude"))
      putString("timestamp", data.getString("timestamp"))
      putBoolean("isMocked", data.getBoolean("isMocked"))
    }
    reactContext.getJSModule(com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, map)
  }

  private fun distanceMeters(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
    val earth = 6_371_000.0
    val phi1 = Math.toRadians(lat1)
    val phi2 = Math.toRadians(lat2)
    val deltaPhi = Math.toRadians(lat2 - lat1)
    val deltaLambda = Math.toRadians(lon2 - lon1)
    val a = sin(deltaPhi / 2) * sin(deltaPhi / 2) +
      cos(phi1) * cos(phi2) * sin(deltaLambda / 2) * sin(deltaLambda / 2)
    return earth * 2 * atan2(sqrt(a), sqrt(1 - a))
  }

  companion object {
    const val ACTION_STOP = "com.attendtrack.mobile.STOP_TRACKING"
    const val EXTRA_SESSION_ID = "session_id"
    const val PREFERENCES = "attendtrack_tracking"
    const val KEY_TRACKING_REQUESTED = "tracking_requested"
    const val KEY_SESSION_ID = "active_session_id"
    private const val CHANNEL_ID = "attendance_tracking_channel"
    private const val NOTIFICATION_ID = 7102
    @Volatile var serviceRunning: Boolean = false
  }
}
