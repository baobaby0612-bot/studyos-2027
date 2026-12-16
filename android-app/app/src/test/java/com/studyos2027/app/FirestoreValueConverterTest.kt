package com.studyos2027.app

import com.studyos2027.app.data.FirestoreValueConverter
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FirestoreValueConverterTest {

    @Test
    fun fromFirestoreDocument_decodesNestedMapsArraysAndPrimitives() {
        val rawDoc = JSONObject(
            """
            {
              "name": "projects/studyos-2027-9e79b/databases/(default)/documents/users/u1/studyos/widget_snapshot",
              "fields": {
                "schemaVersion": { "integerValue": "1" },
                "generatedAt": { "integerValue": "1765890600000" },
                "todayISO": { "stringValue": "2026-12-16" },
                "score": { "doubleValue": 18.75 },
                "optionalNote": { "nullValue": null },
                "widgetStudio": {
                  "mapValue": {
                    "fields": {
                      "showSchoolTkb": { "booleanValue": true },
                      "showTasks": { "booleanValue": false },
                      "dashboardModules": {
                        "arrayValue": {
                          "values": [
                            { "stringValue": "countdown" },
                            { "stringValue": "goals" }
                          ]
                        }
                      }
                    }
                  }
                },
                "emptyArr": { "arrayValue": {} },
                "emptyMap": { "mapValue": {} }
              }
            }
            """.trimIndent()
        )

        val decoded = FirestoreValueConverter.fromFirestoreDocument(rawDoc)
        assertEquals(1L, decoded.getLong("schemaVersion"))
        assertEquals(1765890600000L, decoded.getLong("generatedAt"))
        assertEquals("2026-12-16", decoded.getString("todayISO"))
        assertEquals(18.75, decoded.getDouble("score"), 0.0001)
        assertTrue(decoded.isNull("optionalNote"))

        val ws = decoded.getJSONObject("widgetStudio")
        assertTrue(ws.getBoolean("showSchoolTkb"))
        assertFalse(ws.getBoolean("showTasks"))
        val mods = ws.getJSONArray("dashboardModules")
        assertEquals(2, mods.length())
        assertEquals("countdown", mods.getString(0))
        assertEquals("goals", mods.getString(1))

        assertEquals(0, decoded.getJSONArray("emptyArr").length())
        assertEquals(0, decoded.getJSONObject("emptyMap").length())
    }

    @Test
    fun toFirestoreFields_roundTripsWidgetActionsPayload() {
        val actionObj = JSONObject()
            .put("id", "wa_12345")
            .put("type", "toggle_goal")
            .put("isoDate", "2026-12-16")
            .put("goalId", "goal_1")
            .put("goalIndex", 0)
            .put("done", true)
            .put("createdAt", 1765890700000L)

        val payload = JSONObject()
            .put("updatedAt", 1765890700100L)
            .put("clientId", "and_abc123")
            .put("actions", JSONArray().put(actionObj))

        val firestoreBody = FirestoreValueConverter.toFirestoreFields(payload)
        val fields = firestoreBody.getJSONObject("fields")
        assertEquals("1765890700100", fields.getJSONObject("updatedAt").getString("integerValue"))
        assertEquals("and_abc123", fields.getJSONObject("clientId").getString("stringValue"))

        val roundTripped = FirestoreValueConverter.fromFirestoreDocument(firestoreBody)
        assertEquals(1765890700100L, roundTripped.getLong("updatedAt"))
        assertEquals("and_abc123", roundTripped.getString("clientId"))
        val rtActions = roundTripped.getJSONArray("actions")
        assertEquals(1, rtActions.length())
        val rtAct = rtActions.getJSONObject(0)
        assertEquals("wa_12345", rtAct.getString("id"))
        assertEquals("toggle_goal", rtAct.getString("type"))
        assertTrue(rtAct.getBoolean("done"))
        assertEquals(0L, rtAct.getLong("goalIndex"))
    }
}
