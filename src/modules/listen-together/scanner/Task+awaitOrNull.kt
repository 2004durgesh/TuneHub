package com.anonymous.tunehub.modules

import com.google.android.gms.tasks.Task
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** A Play services task's result once it's done: null when it was cancelled */
internal suspend fun <T> Task<T>.awaitOrNull(): T? = suspendCancellableCoroutine { continuation ->
  addOnSuccessListener { continuation.resume(it) }
  addOnCanceledListener { continuation.resume(null) }
  addOnFailureListener { continuation.resumeWithException(it) }
}
