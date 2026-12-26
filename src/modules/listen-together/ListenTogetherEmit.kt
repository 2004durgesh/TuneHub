package com.anonymous.tunehub.modules

/** Sends a ListenTogetherEvent to JS */
internal typealias ListenTogetherEmit = (event: String, body: Map<String, Any?>) -> Unit
