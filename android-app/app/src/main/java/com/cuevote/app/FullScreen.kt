package com.cuevote.app

import android.graphics.Color
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

// The full screen of YouTube's player, for the button in the player itself. A
// WebView has none unless the app shows it, and the button would do nothing.
//
// WebView hands over the view to show. It lies over the whole window, without
// the system's bars, and the page waits underneath. The player's own button,
// Back, and anything the app has to say about the page (showProblem) end it.
internal class FullScreen(private val activity: ComponentActivity) {

    private var shown: View? = null
    private var callback: WebChromeClient.CustomViewCallback? = null

    // Added after the page's own Back (MainActivity), so it comes first.
    private val back = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = end()
    }

    fun listenToBack() = activity.onBackPressedDispatcher.addCallback(activity, back)

    fun show(view: View?, ended: WebChromeClient.CustomViewCallback?) {
        if (view == null || shown != null) {
            ended?.onCustomViewHidden()
            return
        }
        shown = view
        callback = ended
        view.setBackgroundColor(Color.BLACK)
        window().addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        bars().apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
        back.isEnabled = true
    }

    /** Ends it, also once WebView has ended it: then only the view is left to take away. */
    fun end() {
        val view = shown ?: return
        shown = null
        back.isEnabled = false
        window().removeView(view)
        bars().show(WindowInsetsCompat.Type.systemBars())
        callback?.onCustomViewHidden()
        callback = null
    }

    private fun window() = activity.window.decorView as ViewGroup

    private fun bars() = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
}
