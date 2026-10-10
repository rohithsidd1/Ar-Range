# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# Camera classes are reached through the VisionCamera TurboModule and its
# frame processors, so keep the whole package.
-keep class com.mrousavy.camera.** { *; }

# Firebase Cloud Messaging reaches its receivers and data classes by
# reflection, so keep the Firebase and Play services entry points.
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }

# The true-sheet view manager and dialog are instantiated from JS.
-keep class com.lodev09.truesheet.** { *; }

# The audio recorder/player module is instantiated from JS.
-keep class com.dooboolab.audiorecorderplayer.** { *; }
