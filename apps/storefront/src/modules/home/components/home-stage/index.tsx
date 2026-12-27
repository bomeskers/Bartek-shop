"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import { usePlayer } from "@modules/music/player-context"
import { useLayoutEffect, useRef } from "react"

const LANDSCAPE_SRC = "/media/site/home-loop.mp4"
const PORTRAIT_SRC = "/media/site/home-loop-portrait.mp4"
const PORTRAIT_QUERY = "(max-width: 767px)"

const prepare = (video: HTMLVideoElement) => {
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  video.setAttribute("muted", "")
  video.setAttribute("playsinline", "")
  video.setAttribute("webkit-playsinline", "")
}

const HomeStage = () => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { resume } = usePlayer()
  const resumeRef = useRef(resume)
  resumeRef.current = resume

  const attach = (video: HTMLVideoElement | null) => {
    videoRef.current = video
    if (!video) {
      return
    }

    prepare(video)
    void video.play().catch(() => undefined)
  }

  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) {
      return
    }

    const query = window.matchMedia(PORTRAIT_QUERY)
    let playPending = false

    const play = () => {
      if (document.visibilityState === "hidden") {
        return
      }

      prepare(video)

      if (!video.paused && !video.ended) {
        resumeRef.current()
        return
      }

      if (playPending) {
        return
      }

      playPending = true
      void video
        .play()
        .catch(() => undefined)
        .finally(() => {
          playPending = false
          resumeRef.current()
        })
    }

    const syncSource = () => {
      const next = query.matches ? PORTRAIT_SRC : LANDSCAPE_SRC
      const currentPath = video.currentSrc
        ? new URL(video.currentSrc, window.location.origin).pathname
        : ""

      if (currentPath && currentPath !== next) {
        video.src = next
      }

      play()
    }

    const keepMusic = () => resumeRef.current()
    const resumeIfPaused = () => {
      if (document.visibilityState === "hidden" || video.ended) {
        return
      }

      play()
    }

    syncSource()
    video.addEventListener("loadedmetadata", syncSource)
    video.addEventListener("loadeddata", play)
    video.addEventListener("canplay", play)
    video.addEventListener("playing", keepMusic)
    video.addEventListener("pause", resumeIfPaused)
    query.addEventListener("change", syncSource)
    document.addEventListener("visibilitychange", play)
    window.addEventListener("pageshow", play)
    window.addEventListener("touchstart", play, { passive: true })
    window.addEventListener("click", play)

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        play()
      }
    })
    observer.observe(video)

    const retry = window.setTimeout(play, 400)

    return () => {
      video.removeEventListener("loadedmetadata", syncSource)
      video.removeEventListener("loadeddata", play)
      video.removeEventListener("canplay", play)
      video.removeEventListener("playing", keepMusic)
      video.removeEventListener("pause", resumeIfPaused)
      query.removeEventListener("change", syncSource)
      document.removeEventListener("visibilitychange", play)
      window.removeEventListener("pageshow", play)
      window.removeEventListener("touchstart", play)
      window.removeEventListener("click", play)
      observer.disconnect()
      window.clearTimeout(retry)
    }
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden bg-black text-[#ffd913]">
      <video
        id="home-stage-video"
        ref={attach}
        className="home-stage-video absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        disablePictureInPicture
        controls={false}
        preload="auto"
        aria-hidden="true"
        {...{ "webkit-playsinline": "" }}
      >
        <source src={PORTRAIT_SRC} media={PORTRAIT_QUERY} type="video/mp4" />
        <source src={LANDSCAPE_SRC} type="video/mp4" />
      </video>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
        <h1 className="m-0 leading-none">
          <LocalizedClientLink
            href="/"
            className="font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none text-white"
          >
            BARTEK
          </LocalizedClientLink>
        </h1>
      </div>
      <SiteMenu />
    </div>
  )
}

export default HomeStage
