package com.parentalcontrol.child.system

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.parentalcontrol.child.R

/**
 * Device admin: while active, Android won't uninstall the app until admin is turned off first,
 * and turning it off is reported to the parent.
 */
class AdminReceiver : DeviceAdminReceiver() {
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        Tamper.report(context, Tamper.UNINSTALL_ATTEMPT, "admin_disable_requested")
        return context.getString(R.string.admin_disable_warning)
    }

    override fun onDisabled(context: Context, intent: Intent) {
        Tamper.report(context, Tamper.APP_DISABLED, "admin_disabled")
    }

    companion object {
        fun component(context: Context) = ComponentName(context, AdminReceiver::class.java)

        fun isActive(context: Context): Boolean =
            context.getSystemService(DevicePolicyManager::class.java).isAdminActive(component(context))
    }
}
