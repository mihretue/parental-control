package com.parentalcontrol.child.ui

import android.Manifest
import android.app.Activity
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.net.VpnService
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.parentalcontrol.child.R
import com.parentalcontrol.child.system.AdminReceiver

/** One permission the app needs, how to check it and how to ask for it. */
class SetupStep(
    val title: Int,
    val description: Int,
    val required: Boolean,
    val isDone: (Context) -> Boolean,
    val open: (Activity) -> Unit,
)

object SetupSteps {
    const val REQUEST_VPN = 10

    val all: List<SetupStep> = listOf(
        SetupStep(R.string.step_vpn, R.string.step_vpn_desc, true,
            { VpnService.prepare(it) == null },
            { a -> VpnService.prepare(a)?.let { a.startActivityForResult(it, REQUEST_VPN) } }),
        SetupStep(R.string.step_usage, R.string.step_usage_desc, true, ::hasUsageAccess,
            { it.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }),
        SetupStep(R.string.step_overlay, R.string.step_overlay_desc, true,
            { Settings.canDrawOverlays(it) },
            { it.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${it.packageName}"))) }),
        SetupStep(R.string.step_admin, R.string.step_admin_desc, true,
            { AdminReceiver.isActive(it) },
            { a ->
                a.startActivity(Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                    .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, AdminReceiver.component(a))
                    .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, a.getString(R.string.step_admin_desc)))
            }),
        SetupStep(R.string.step_notifications, R.string.step_notifications_desc, false,
            { Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(it, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED },
            { if (Build.VERSION.SDK_INT >= 33) ActivityCompat.requestPermissions(it, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 11) }),
        SetupStep(R.string.step_battery, R.string.step_battery_desc, false,
            { it.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(it.packageName) },
            { it.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }),
        SetupStep(R.string.step_always_on, R.string.step_always_on_desc, false,
            { false },
            { it.startActivity(Intent(Settings.ACTION_VPN_SETTINGS)) }),
    )

    fun requiredDone(context: Context): Boolean = all.filter { it.required }.all { it.isDone(context) }

    private fun hasUsageAccess(context: Context): Boolean {
        val ops = context.getSystemService(AppOpsManager::class.java)
        val mode = if (Build.VERSION.SDK_INT >= 29) {
            ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        } else {
            @Suppress("DEPRECATION")
            ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }
}
