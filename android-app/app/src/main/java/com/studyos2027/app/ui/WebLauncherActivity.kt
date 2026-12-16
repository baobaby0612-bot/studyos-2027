package com.studyos2027.app.ui

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class WebLauncherActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val path = intent?.getStringExtra(DeepLinkHelper.EXTRA_WEB_PATH).orEmpty()
        DeepLinkHelper.openWebInCustomTabs(this, path)
        finish()
    }
}
