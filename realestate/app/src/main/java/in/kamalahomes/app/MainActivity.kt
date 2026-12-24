package `in`.kamalahomes.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.SystemBarStyle
import androidx.activity.viewModels
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore

class AppModel(app: android.app.Application) : AndroidViewModel(app) {
    val state = AppState(
        if (BuildConfig.FB_APP.isBlank()) DemoBackend()
        else {
            val fb = FirebaseApp.getApps(app).firstOrNull() ?: FirebaseApp.initializeApp(app, FirebaseOptions.Builder()
                .setProjectId(BuildConfig.FB_PROJECT).setApplicationId(BuildConfig.FB_APP).setApiKey(BuildConfig.FB_KEY).build())
            FirebaseBackend(FirebaseAuth.getInstance(fb), FirebaseFirestore.getInstance(fb), viewModelScope)
        }, viewModelScope, app)
}

class MainActivity : ComponentActivity() {
    private val model: AppModel by viewModels()
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val light = SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
        enableEdgeToEdge(light, light)
        setContent { KamalaApp(model.state) }
    }
}
