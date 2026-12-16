plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.studyos2027.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.studyos2027.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 3
        versionName = "2.1.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        create("release") {
            val ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            val ksFile = if (!ksPath.isNullOrBlank()) file(ksPath) else null
            if (ksFile != null && ksFile.exists()) {
                storeFile = ksFile
                storePassword = System.getenv("ANDROID_KEYSTORE_PASS") ?: "studyos2027"
                keyAlias = System.getenv("ANDROID_KEY_ALIAS") ?: "studyos2027"
                keyPassword = System.getenv("ANDROID_KEY_PASS") ?: (System.getenv("ANDROID_KEYSTORE_PASS") ?: "studyos2027")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            val hasCustomKeystore = !ksPath.isNullOrBlank() && file(ksPath).exists()
            signingConfig = if (hasCustomKeystore) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
        viewBinding = false
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

val syncWebAssets by tasks.registering(Sync::class) {
    val repoRoot = rootProject.projectDir.parentFile
    val webAssetsDir = file("src/main/assets/web")
    from(repoRoot) {
        include("index.html", "manifest.json", "sw.js", "*.js", "*.css")
        include("data/**")
        exclude(
            "android-app/**",
            "docs/**",
            "scripts/**",
            ".git/**",
            ".github/**",
            "tenschool-api/**"
        )
    }
    into(webAssetsDir)
}

tasks.named("preBuild").configure {
    dependsOn(syncWebAssets)
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.fragment:fragment-ktx:1.8.4")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("androidx.browser:browser:1.8.0")
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
