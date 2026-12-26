package com.anonymous.tunehub.modules

/**
 * The offline party's file requests, on a connection of their own: a guest sends `GET <key> <songId>`, and the host
 * answers `OK <length>` and the file's bytes, or `NO` when it hasn't got the song or the key is wrong.
 */
internal object FileLines {
  const val GET = "GET"
  const val OK = "OK "
  const val NO = "NO"
  const val MAX_LINE = 256
  const val EXTENSION = "m4a"

  /** Song ids name files, so only these characters: never a path */
  val SONG_ID = Regex("^[A-Za-z0-9_-]{1,64}$")
}
