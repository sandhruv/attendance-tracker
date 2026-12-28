package com.attendtrack.mobile.tracking

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.content.ContentValues
import java.util.UUID

data class PendingLocation(
  val clientEventId: String,
  val sessionId: String,
  val latitude: Double,
  val longitude: Double,
  val accuracy: Double?,
  val altitude: Double?,
  val speed: Double?,
  val bearing: Double?,
  val timestamp: String,
  val isMocked: Boolean,
  val provider: String,
  val eventType: String,
)

class LocationRepository(context: Context) : SQLiteOpenHelper(context, DATABASE, null, VERSION) {
  override fun onCreate(db: SQLiteDatabase) {
    db.execSQL(
      """CREATE TABLE pending_locations (
        client_event_id TEXT PRIMARY KEY NOT NULL,
        session_id TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        accuracy REAL,
        altitude REAL,
        speed REAL,
        bearing REAL,
        timestamp TEXT NOT NULL,
        is_mocked INTEGER NOT NULL,
        provider TEXT NOT NULL,
        event_type TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'pending',
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at TEXT NOT NULL
      )""".trimIndent(),
    )
    db.execSQL("CREATE INDEX ix_pending_session_time ON pending_locations(session_id, timestamp)")
    db.execSQL("CREATE INDEX ix_pending_sync_status ON pending_locations(sync_status, created_at)")
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
    if (oldVersion < 2) {
      db.execSQL("ALTER TABLE pending_locations ADD COLUMN retry_count INTEGER NOT NULL DEFAULT 0")
      db.execSQL("ALTER TABLE pending_locations ADD COLUMN last_error TEXT")
    }
  }

  fun insert(
    sessionId: String,
    latitude: Double,
    longitude: Double,
    accuracy: Double?,
    altitude: Double?,
    speed: Double?,
    bearing: Double?,
    timestamp: String,
    isMocked: Boolean,
    provider: String,
    eventType: String,
  ): String {
    val eventId = UUID.randomUUID().toString()
    val values = ContentValues().apply {
      put("client_event_id", eventId)
      put("session_id", sessionId)
      put("latitude", latitude)
      put("longitude", longitude)
      if (accuracy != null) put("accuracy", accuracy)
      if (altitude != null) put("altitude", altitude)
      if (speed != null) put("speed", speed)
      if (bearing != null) put("bearing", bearing)
      put("timestamp", timestamp)
      put("is_mocked", if (isMocked) 1 else 0)
      put("provider", provider)
      put("event_type", eventType)
      put("created_at", java.time.Instant.now().toString())
      put("sync_status", "pending")
    }
    writableDatabase.insertOrThrow("pending_locations", null, values)
    return eventId
  }

  fun pending(limit: Int = 100): List<PendingLocation> {
    val result = mutableListOf<PendingLocation>()
    readableDatabase.query(
      "pending_locations",
      arrayOf("client_event_id", "session_id", "latitude", "longitude", "accuracy", "altitude", "speed", "bearing", "timestamp", "is_mocked", "provider", "event_type"),
      "sync_status = ?",
      arrayOf("pending"),
      null,
      null,
      "timestamp ASC",
      limit.toString(),
    ).use { cursor ->
      while (cursor.moveToNext()) {
        result.add(readRecord(cursor))
      }
    }
    return result
  }

  fun latest(): PendingLocation? {
    readableDatabase.query(
      "pending_locations",
      arrayOf("client_event_id", "session_id", "latitude", "longitude", "accuracy", "altitude", "speed", "bearing", "timestamp", "is_mocked", "provider", "event_type"),
      null,
      null,
      null,
      null,
      "timestamp DESC",
      "1",
    ).use { cursor ->
      return if (cursor.moveToFirst()) readRecord(cursor) else null
    }
  }

  private fun readRecord(cursor: android.database.Cursor): PendingLocation {
    fun optionalDouble(name: String): Double? {
      val index = cursor.getColumnIndexOrThrow(name)
      return if (cursor.isNull(index)) null else cursor.getDouble(index)
    }
    return PendingLocation(
      clientEventId = cursor.getString(cursor.getColumnIndexOrThrow("client_event_id")),
      sessionId = cursor.getString(cursor.getColumnIndexOrThrow("session_id")),
      latitude = cursor.getDouble(cursor.getColumnIndexOrThrow("latitude")),
      longitude = cursor.getDouble(cursor.getColumnIndexOrThrow("longitude")),
      accuracy = optionalDouble("accuracy"),
      altitude = optionalDouble("altitude"),
      speed = optionalDouble("speed"),
      bearing = optionalDouble("bearing"),
      timestamp = cursor.getString(cursor.getColumnIndexOrThrow("timestamp")),
      isMocked = cursor.getInt(cursor.getColumnIndexOrThrow("is_mocked")) != 0,
      provider = cursor.getString(cursor.getColumnIndexOrThrow("provider")),
      eventType = cursor.getString(cursor.getColumnIndexOrThrow("event_type")),
    )
  }

  fun pendingCount(): Int {
    readableDatabase.rawQuery("SELECT COUNT(*) FROM pending_locations WHERE sync_status != 'synced'", null).use { cursor ->
      return if (cursor.moveToFirst()) cursor.getInt(0) else 0
    }
  }

  fun markSynced(eventIds: List<String>) {
    if (eventIds.isEmpty()) return
    val db = writableDatabase
    db.beginTransaction()
    try {
      eventIds.forEach { id ->
        db.execSQL(
          "UPDATE pending_locations SET sync_status = 'synced', last_error = NULL WHERE client_event_id = ?",
          arrayOf(id),
        )
      }
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  }

  fun markFailed(eventId: String, message: String) {
    writableDatabase.execSQL(
      "UPDATE pending_locations SET sync_status = 'failed', retry_count = retry_count + 1, last_error = ? WHERE client_event_id = ?",
      arrayOf(message.take(500), eventId),
    )
  }

  companion object {
    private const val DATABASE = "attendtrack-locations.db"
    private const val VERSION = 2
  }
}
