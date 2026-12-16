package com.studyos2027.app.data

import org.json.JSONArray
import org.json.JSONObject

object FirestoreValueConverter {

    fun fromFirestoreDocument(docJson: JSONObject): JSONObject {
        val fields = docJson.optJSONObject("fields") ?: return JSONObject()
        return decodeFieldsMap(fields)
    }

    fun decodeFieldsMap(fields: JSONObject): JSONObject {
        val out = JSONObject()
        val keys = fields.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            val typedVal = fields.optJSONObject(key) ?: continue
            out.put(key, decodeTypedValue(typedVal))
        }
        return out
    }

    fun decodeTypedValue(typed: JSONObject): Any {
        if (typed.has("nullValue")) return JSONObject.NULL
        if (typed.has("booleanValue")) return typed.optBoolean("booleanValue", false)
        if (typed.has("stringValue")) return typed.optString("stringValue", "")
        if (typed.has("timestampValue")) return typed.optString("timestampValue", "")
        if (typed.has("integerValue")) {
            val raw = typed.opt("integerValue")
            return when (raw) {
                is Number -> raw.toLong()
                is String -> raw.toLongOrNull() ?: 0L
                else -> 0L
            }
        }
        if (typed.has("doubleValue")) {
            val raw = typed.opt("doubleValue")
            return when (raw) {
                is Number -> raw.toDouble()
                is String -> raw.toDoubleOrNull() ?: 0.0
                else -> 0.0
            }
        }
        if (typed.has("arrayValue")) {
            val arrObj = typed.optJSONObject("arrayValue") ?: return JSONArray()
            val values = arrObj.optJSONArray("values") ?: return JSONArray()
            val out = JSONArray()
            for (i in 0 until values.length()) {
                val itemObj = values.optJSONObject(i)
                if (itemObj != null) {
                    out.put(decodeTypedValue(itemObj))
                }
            }
            return out
        }
        if (typed.has("mapValue")) {
            val mapObj = typed.optJSONObject("mapValue") ?: return JSONObject()
            val innerFields = mapObj.optJSONObject("fields") ?: return JSONObject()
            return decodeFieldsMap(innerFields)
        }
        return JSONObject.NULL
    }

    fun toFirestoreFields(jsonObject: JSONObject): JSONObject {
        val fields = encodeFieldsMap(jsonObject)
        return JSONObject().put("fields", fields)
    }

    fun encodeFieldsMap(jsonObject: JSONObject): JSONObject {
        val fields = JSONObject()
        val keys = jsonObject.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            val value = jsonObject.opt(key)
            fields.put(key, encodeTypedValue(value))
        }
        return fields
    }

    fun encodeTypedValue(value: Any?): JSONObject {
        val out = JSONObject()
        when (value) {
            null, JSONObject.NULL -> out.put("nullValue", JSONObject.NULL)
            is Boolean -> out.put("booleanValue", value)
            is Int, is Long, is Short, is Byte -> out.put("integerValue", value.toString())
            is Float, is Double -> {
                val d = (value as Number).toDouble()
                out.put("doubleValue", if (d.isFinite()) d else 0.0)
            }
            is String -> out.put("stringValue", value)
            is JSONArray -> {
                val arrValues = JSONArray()
                for (i in 0 until value.length()) {
                    arrValues.put(encodeTypedValue(value.opt(i)))
                }
                out.put("arrayValue", JSONObject().put("values", arrValues))
            }
            is JSONObject -> {
                out.put("mapValue", JSONObject().put("fields", encodeFieldsMap(value)))
            }
            else -> out.put("stringValue", value.toString())
        }
        return out
    }
}
