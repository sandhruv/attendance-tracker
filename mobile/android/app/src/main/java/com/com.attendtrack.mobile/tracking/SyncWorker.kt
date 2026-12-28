package com.attendtrack.mobile.tracking

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

object LocationSyncScheduler {
  fun enqueue(context: Context) {
    val constraints = Constraints.Builder()
      .setRequiredNetworkType(NetworkType.CONNECTED)
      .build()
    val request = OneTimeWorkRequestBuilder<SyncWorker>()
      .setConstraints(constraints)
      .setBackoffCriteria(
        androidx.work.BackoffPolicy.EXPONENTIAL,
        30,
        TimeUnit.SECONDS,
      )
      .build()
    WorkManager.getInstance(context).enqueueUniqueWork(
      WORK_NAME,
      ExistingWorkPolicy.APPEND_OR_REPLACE,
      request,
    )
  }

  const val WORK_NAME = "attendtrack-pending-location-sync"
}

class SyncWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    val credentials = try {
      encryptedPreferences()
    } catch (error: Exception) {
      return Result.failure()
    }
    val token = credentials.getString(KEY_ACCESS_TOKEN, null) ?: return Result.failure()
    val apiBaseUrl = credentials.getString(KEY_API_BASE_URL, null) ?: return Result.failure()
    val repository = LocationRepository(applicationContext)
    return try {
      while (true) {
        val locations = repository.pending(100)
        if (locations.isEmpty()) break
        val groups = locations.groupBy { it.sessionId }
        for ((sessionId, events) in groups) {
          val response = sendBatch(apiBaseUrl, token, sessionId, events)
          val results = response.optJSONArray("results") ?: throw IOException("Missing batch results")
          if (results.length() != events.size) {
            throw IOException("Batch response did not confirm every submitted event")
          }
          for (index in 0 until results.length()) {
            val item = results.optJSONObject(index) ?: throw IOException("Malformed batch result")
            val id = item.optString("client_event_id")
            if (id.isBlank()) throw IOException("Batch result is missing an event ID")
            when (item.optString("status")) {
              "inserted", "duplicate" -> repository.markSynced(listOf(id))
              "rejected" -> repository.markFailed(id, item.optString("error", "Server rejected location event"))
              else -> throw IOException("Batch result has an unknown status")
            }
          }
        }
      }
      Result.success()
    } catch (_: IOException) {
      Result.retry()
    } catch (_: Exception) {
      Result.retry()
    } finally {
      repository.close()
    }
  }

  private fun sendBatch(
    baseUrl: String,
    token: String,
    sessionId: String,
    events: List<PendingLocation>,
  ): JSONObject {
    val url = URL("${baseUrl.trimEnd('/')}/attendance/pings/batch")
    val connection = url.openConnection() as HttpURLConnection
    try {
      connection.requestMethod = "POST"
      connection.connectTimeout = 15_000
      connection.readTimeout = 20_000
      connection.doOutput = true
      connection.setRequestProperty("Authorization", "Bearer $token")
      connection.setRequestProperty("Content-Type", "application/json")
      val locations = JSONArray()
      events.forEach { event ->
        locations.put(JSONObject().apply {
          put("client_event_id", event.clientEventId)
          put("latitude", event.latitude)
          put("longitude", event.longitude)
          put("accuracy", event.accuracy ?: JSONObject.NULL)
          put("altitude", event.altitude ?: JSONObject.NULL)
          put("speed", event.speed ?: JSONObject.NULL)
          put("bearing", event.bearing ?: JSONObject.NULL)
          put("timestamp", event.timestamp)
          put("is_mocked", event.isMocked)
          put("provider", event.provider)
          put("event_type", event.eventType)
        })
      }
      val body = JSONObject().put("session_id", sessionId).put("locations", locations).toString()
      connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
      val code = connection.responseCode
      val stream = if (code in 200..299) connection.inputStream else connection.errorStream
      val content = stream?.bufferedReader()?.use { it.readText() } ?: ""
      if (code !in 200..299) throw IOException("Location sync failed with HTTP $code")
      return JSONObject(content)
    } finally {
      connection.disconnect()
    }
  }

  private fun encryptedPreferences() = EncryptedSharedPreferences.create(
    applicationContext,
    PREFS_NAME,
    MasterKey.Builder(applicationContext)
      .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
      .build(),
    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
  )

  companion object {
    const val PREFS_NAME = "attendtrack_sync_secure"
    const val KEY_ACCESS_TOKEN = "access_token"
    const val KEY_API_BASE_URL = "api_base_url"
  }
}
