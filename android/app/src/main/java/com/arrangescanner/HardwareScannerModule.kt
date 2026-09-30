package com.arrangescanner

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.KeyEvent
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.Locale

class HardwareScannerModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext),
    LifecycleEventListener {
    private var receiver: BroadcastReceiver? = null
    private var captureEnabled = false
    private val hid = StringBuilder()
    private var hidStartedAt = 0L
    private var hidLastAt = 0L
    private var lastEmitAt = 0L
    private var lastEmitCode = ""
    private var profileQueued = false

    init {
        reactContext.addLifecycleEventListener(this)
        instance = this
    }

    override fun getName(): String = NAME

    override fun invalidate() {
        unregisterDw()
        if (instance === this) instance = null
        super.invalidate()
    }

    @ReactMethod
    fun addListener(eventName: String?) {
        // RN event emitter contract
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // RN event emitter contract
    }

    @ReactMethod
    fun getCapabilities(promise: Promise) {
        val map = Arguments.createMap()
        map.putBoolean("zebra", hasDataWedge())
        map.putString("manufacturer", Build.MANUFACTURER ?: "")
        map.putString("model", Build.MODEL ?: "")
        promise.resolve(map)
    }

    @ReactMethod
    fun setCaptureEnabled(enabled: Boolean) {
        captureEnabled = enabled
        if (!enabled) resetHid()
    }

    @ReactMethod
    fun prepareZebra(promise: Promise) {
        if (!hasDataWedge()) {
            promise.resolve(false)
            return
        }
        registerDw()
        createProfile()
        promise.resolve(true)
    }

    override fun onHostResume() {
        if (!hasDataWedge()) return
        registerDw()
        createProfile()
    }

    override fun onHostPause() {
        // Keep the receiver. Scans only matter in the foreground activity,
        // but unregistering here drops the first trigger after a permission sheet.
    }

    override fun onHostDestroy() {
        unregisterDw()
    }

    fun handleKey(event: KeyEvent): Boolean {
        if (!captureEnabled) return false
        if (event.action != KeyEvent.ACTION_DOWN) {
            return event.keyCode == KeyEvent.KEYCODE_ENTER ||
                event.keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER ||
                event.keyCode == KeyEvent.KEYCODE_TAB
        }
        val now = SystemClock.uptimeMillis()
        if (event.keyCode == KeyEvent.KEYCODE_ENTER ||
            event.keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER ||
            event.keyCode == KeyEvent.KEYCODE_TAB
        ) {
            val started = hidStartedAt
            val code = hid.toString().trim()
            resetHid()
            if (isScannerBurst(code, now, started)) {
                emit(code, "hid")
                return true
            }
            return false
        }
        val ch = event.unicodeChar.toChar()
        if (ch.code == 0 || ch.isISOControl()) return false
        if (hid.isNotEmpty() && now - hidLastAt > HID_GAP_MS) {
            resetHid()
        }
        if (hid.isEmpty()) hidStartedAt = now
        if (hid.length < HID_MAX) hid.append(ch)
        hidLastAt = now
        return true
    }

    private fun isScannerBurst(
        code: String,
        now: Long,
        started: Long,
    ): Boolean {
        if (code.length < 3 || started <= 0L) return false
        val span = now - started
        return span in 1..HID_BURST_MS || code.length >= 8
    }

    private fun resetHid() {
        hid.setLength(0)
        hidStartedAt = 0L
        hidLastAt = 0L
    }

    private fun emit(
        raw: String,
        source: String,
    ) {
        val code = raw.trim()
        if (code.isEmpty()) return
        val now = SystemClock.uptimeMillis()
        if (code == lastEmitCode && now - lastEmitAt < DEBOUNCE_MS) return
        lastEmitCode = code
        lastEmitAt = now
        if (!reactContext.hasActiveReactInstance()) return
        val map = Arguments.createMap()
        map.putString("code", code)
        map.putString("source", source)
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(EVENT, map)
    }

    private fun hasDataWedge(): Boolean {
        val pm = reactContext.packageManager
        val pkgs = arrayOf("com.symbol.datawedge", "com.symbol.datawedge.api")
        for (pkg in pkgs) {
            try {
                if (Build.VERSION.SDK_INT >= 33) {
                    pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
                } else {
                    @Suppress("DEPRECATION")
                    pm.getPackageInfo(pkg, 0)
                }
                return true
            } catch (_: Exception) {
            }
        }
        val maker = (Build.MANUFACTURER ?: "").lowercase(Locale.US)
        return maker.contains("zebra") || maker.contains("motorola")
    }

    private fun registerDw() {
        if (receiver != null) return
        val rec =
            object : BroadcastReceiver() {
                override fun onReceive(
                    context: Context?,
                    intent: Intent?,
                ) {
                    if (intent == null) return
                    val code =
                        intent.getStringExtra("com.symbol.datawedge.data_string")
                            ?: intent.getStringExtra("com.motorolasolutions.emdk.datawedge.data_string")
                            ?: return
                    emit(code, "zebra")
                }
            }
        val filter = IntentFilter(DW_ACTION)
        filter.addCategory(Intent.CATEGORY_DEFAULT)
        if (Build.VERSION.SDK_INT >= 33) {
            reactContext.registerReceiver(rec, filter, Context.RECEIVER_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            reactContext.registerReceiver(rec, filter)
        }
        receiver = rec
    }

    private fun unregisterDw() {
        val rec = receiver ?: return
        try {
            reactContext.unregisterReceiver(rec)
        } catch (_: Exception) {
        }
        receiver = null
    }

    private fun createProfile() {
        sendDw("com.symbol.datawedge.api.CREATE_PROFILE", DW_PROFILE)
        if (profileQueued) {
            sendDw("com.symbol.datawedge.api.SWITCH_TO_PROFILE", DW_PROFILE)
            return
        }
        profileQueued = true
        Handler(Looper.getMainLooper()).postDelayed({ applyProfile() }, 300)
    }

    private fun applyProfile() {
        setPlugin(
            "BARCODE",
            Bundle().apply {
                putString("scanner_selection", "auto")
                putString("scanner_input_enabled", "true")
            },
        )
        setPlugin(
            "INTENT",
            Bundle().apply {
                putString("intent_output_enabled", "true")
                putString("intent_action", DW_ACTION)
                putString("intent_category", Intent.CATEGORY_DEFAULT)
                putString("intent_delivery", "2")
                putString("intent_delivery_mode", "2")
            },
        )
        setPlugin(
            "KEYSTROKE",
            Bundle().apply {
                putString("keystroke_output_enabled", "false")
            },
        )
        val app = Bundle()
        app.putString("PACKAGE_NAME", reactContext.packageName)
        app.putStringArray("ACTIVITY_LIST", arrayOf("*"))
        val assoc = Bundle()
        assoc.putString("PROFILE_NAME", DW_PROFILE)
        assoc.putString("PROFILE_ENABLED", "true")
        assoc.putString("CONFIG_MODE", "UPDATE")
        assoc.putParcelableArray("APP_LIST", arrayOf(app))
        sendDw("com.symbol.datawedge.api.SET_CONFIG", assoc)
        sendDw("com.symbol.datawedge.api.SWITCH_TO_PROFILE", DW_PROFILE)
    }

    private fun setPlugin(
        name: String,
        params: Bundle,
    ) {
        val plugin = Bundle()
        plugin.putString("PLUGIN_NAME", name)
        plugin.putString("RESET_CONFIG", "true")
        plugin.putBundle("PARAM_LIST", params)
        val config = Bundle()
        config.putString("PROFILE_NAME", DW_PROFILE)
        config.putString("PROFILE_ENABLED", "true")
        config.putString("CONFIG_MODE", "UPDATE")
        config.putBundle("PLUGIN_CONFIG", plugin)
        sendDw("com.symbol.datawedge.api.SET_CONFIG", config)
    }

    private fun sendDw(
        extraName: String,
        extra: Any,
    ) {
        val intent = Intent()
        intent.action = "com.symbol.datawedge.api.ACTION"
        when (extra) {
            is String -> intent.putExtra(extraName, extra)
            is Bundle -> intent.putExtra(extraName, extra)
        }
        reactContext.sendBroadcast(intent)
    }

    companion object {
        const val NAME = "HardwareScanner"
        const val EVENT = "hardwareScan"
        const val DW_PROFILE = "ARRange"
        const val DW_ACTION = "com.arrangescanner.SCAN"
        private const val HID_GAP_MS = 180L
        private const val HID_BURST_MS = 800L
        private const val HID_MAX = 128
        private const val DEBOUNCE_MS = 400L

        @Volatile
        var instance: HardwareScannerModule? = null

        fun onKeyEvent(event: KeyEvent): Boolean = instance?.handleKey(event) ?: false
    }
}
