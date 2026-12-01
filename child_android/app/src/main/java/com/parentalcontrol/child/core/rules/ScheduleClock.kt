package com.parentalcontrol.child.core.rules

/** A moment in the family's timezone. */
data class LocalMoment(
    /** 0 = Sunday … 6 = Saturday */
    val weekday: Int,
    /** Minutes after midnight. */
    val minute: Int,
)

object ScheduleClock {
    /**
     * Whether [s] is running at [now]. An overnight window (21:00 → 06:00) belongs to the day it
     * starts: with days = {Mon}, it covers Monday 21:00 until Tuesday 06:00.
     */
    fun isActive(s: Schedule, now: LocalMoment): Boolean {
        if (s.startMinute == s.endMinute) return false
        if (s.startMinute < s.endMinute) {
            return now.weekday in s.days && now.minute >= s.startMinute && now.minute < s.endMinute
        }
        val yesterday = (now.weekday + 6) % 7
        return (now.weekday in s.days && now.minute >= s.startMinute) ||
            (yesterday in s.days && now.minute < s.endMinute)
    }

    /** The first running schedule, if any. */
    fun active(schedules: List<Schedule>, now: LocalMoment): Schedule? = schedules.firstOrNull { isActive(it, now) }

    /** Minutes until [s] ends, counted from [now] (assumes it is running). */
    fun minutesLeft(s: Schedule, now: LocalMoment): Int {
        val left = s.endMinute - now.minute
        return if (left > 0) left else left + 24 * 60
    }
}
