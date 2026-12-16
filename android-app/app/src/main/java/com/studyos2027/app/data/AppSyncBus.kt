package com.studyos2027.app.data

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow

/**
 * Event bus nhẹ trong tiến trình App để đồng bộ tức thì giữa Popup Widget,
 * SyncWorker nền và các Fragment Native đang mở (Today / WeekCalendar / Settings).
 */
object AppSyncBus {
    private val _events = MutableSharedFlow<Long>(
        replay = 0,
        extraBufferCapacity = 64
    )
    val events: SharedFlow<Long> = _events.asSharedFlow()

    private val _nativeOriginEvents = MutableSharedFlow<Long>(
        replay = 0,
        extraBufferCapacity = 64
    )
    val nativeOriginEvents: SharedFlow<Long> = _nativeOriginEvents.asSharedFlow()

    fun notifyUpdated(timestamp: Long = System.currentTimeMillis(), fromWeb: Boolean = false) {
        _events.tryEmit(timestamp)
        if (!fromWeb) {
            _nativeOriginEvents.tryEmit(timestamp)
        }
    }
}
