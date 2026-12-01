package com.parentalcontrol.child.core

import com.parentalcontrol.child.core.rules.AppRule
import com.parentalcontrol.child.core.rules.BlockReason
import com.parentalcontrol.child.core.rules.CategoryLimit
import com.parentalcontrol.child.core.rules.LocalMoment
import com.parentalcontrol.child.core.rules.LockState
import com.parentalcontrol.child.core.rules.Policy
import com.parentalcontrol.child.core.rules.Rules
import com.parentalcontrol.child.core.rules.Schedule
import com.parentalcontrol.child.core.rules.ScheduleClock
import com.parentalcontrol.child.core.rules.UsageToday
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PolicyTest {
    private val schoolNights = Schedule("bed", "Bedtime", setOf(0, 1, 2, 3, 4), 21 * 60, 6 * 60) // Sun–Thu nights
    private val noUsage = UsageToday(0, emptyMap(), emptyMap())
    private val tuesdayNoon = LocalMoment(2, 12 * 60)

    private fun decide(
        rules: Rules,
        app: String = "com.game",
        category: String = "games",
        usage: UsageToday = noUsage,
        lock: LockState = LockState(),
        now: LocalMoment = tuesdayNoon,
        nowMillis: Long = 0,
    ) = Policy.decide(app, category, rules, usage, lock, now, nowMillis, exempt = setOf("com.parentalcontrol.child"))

    @Test fun overnightScheduleBelongsToTheDayItStarts() {
        assertTrue(ScheduleClock.isActive(schoolNights, LocalMoment(1, 22 * 60))) // Mon 22:00
        assertTrue(ScheduleClock.isActive(schoolNights, LocalMoment(2, 5 * 60))) // Tue 05:00 (Mon night)
        assertFalse(ScheduleClock.isActive(schoolNights, LocalMoment(5, 22 * 60))) // Fri 22:00
        assertTrue(ScheduleClock.isActive(schoolNights, LocalMoment(5, 5 * 60))) // Fri 05:00 (Thu night)
        assertFalse(ScheduleClock.isActive(schoolNights, LocalMoment(6, 5 * 60))) // Sat 05:00
        assertEquals(60, ScheduleClock.minutesLeft(schoolNights, LocalMoment(2, 5 * 60)))
    }

    @Test fun manualLockBlocksEverythingButExemptApps() {
        val lock = LockState(manualLock = true)
        assertEquals(BlockReason.LOCKED, decide(Rules(), lock = lock).reason)
        assertNull(decide(Rules(), app = "com.parentalcontrol.child", lock = lock).reason)
    }

    @Test fun scheduleAllowsAlwaysAllowedAndScheduleApps() {
        val rules = Rules(
            schedules = listOf(schoolNights.copy(allowedApps = setOf("com.alarm"))),
            alwaysAllowedApps = setOf("com.maps"),
        )
        val night = LocalMoment(1, 23 * 60)
        assertEquals(BlockReason.SCHEDULE, decide(rules, now = night).reason)
        assertNull(decide(rules, app = "com.maps", now = night).reason)
        assertNull(decide(rules, app = "com.alarm", now = night).reason)
    }

    @Test fun dailyLimitCountsBonusMinutes() {
        val usage = UsageToday(130, emptyMap(), emptyMap())
        assertEquals(BlockReason.DAILY_LIMIT, decide(Rules(dailyLimitMinutes = 120), usage = usage).reason)
        assertNull(decide(Rules(dailyLimitMinutes = 120, bonusMinutesToday = 15), usage = usage).reason)
    }

    @Test fun unlockOverridePausesScheduleAndLimitButNotAppBlocks() {
        val rules = Rules(
            dailyLimitMinutes = 10,
            schedules = listOf(schoolNights),
            appRules = listOf(AppRule("com.blocked", AppRule.Mode.BLOCK)),
        )
        val lock = LockState(overrideUntil = 1_000)
        val usage = UsageToday(60, emptyMap(), emptyMap())
        val night = LocalMoment(1, 23 * 60)
        assertNull(decide(rules, usage = usage, lock = lock, now = night, nowMillis = 500).reason)
        assertEquals(BlockReason.SCHEDULE, decide(rules, usage = usage, lock = lock, now = night, nowMillis = 1_500).reason)
        assertEquals(BlockReason.APP_BLOCKED, decide(rules, app = "com.blocked", lock = lock, nowMillis = 500).reason)
    }

    @Test fun perAppAndCategoryLimits() {
        val rules = Rules(
            appRules = listOf(AppRule("org.telegram.messenger", AppRule.Mode.LIMIT, 60)),
            categoryLimits = listOf(CategoryLimit("games", 30)),
        )
        val usage = UsageToday(100, mapOf("org.telegram.messenger" to 60), mapOf("games" to 30))
        assertEquals(BlockReason.APP_LIMIT, decide(rules, app = "org.telegram.messenger", category = "messaging", usage = usage).reason)
        assertEquals(BlockReason.CATEGORY_LIMIT, decide(rules, usage = usage).reason)
        assertNull(decide(rules, app = "com.reader", category = "education", usage = usage).reason)
    }
}
