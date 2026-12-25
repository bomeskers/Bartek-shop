"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import { usePlayer } from "@modules/music/player-context"
import { useEffect, useRef } from "react"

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

  useEffect(() => {
    const video = videoRef.current
    if (!video) {
      return
    }

    const query = window.matchMedia(PORTRAIT_QUERY)

    const play = () => {
      if (document.visibilityState === "hidden") {
        return
      }

      prepare(video)
      void video
        .play()
        .catch(() => undefined)
        .finally(() => resumeRef.current())
    }

    const syncSource = () => {
      const next = query.matches ? PORTRAIT_SRC : LANDSCAPE_SRC
      if (video.currentSrc.endsWith(next)) {
        play()
        return
      }

      video.src = next
      play()
    }

    const keepMusic = () => resumeRef.current()

    play()
    video.addEventListener("loadedmetadata", play)
    video.addEventListener("loadeddata", play)
    video.addEventListener("canplay", play)
    video.addEventListener("playing", keepMusic)
    query.addEventListener("change", syncSource)
    document.addEventListener("visibilitychange", play)
    window.addEventListener("pageshow", play)

    return () => {
      video.removeEventListener("loadedmetadata", play)
      video.removeEventListener("loadeddata", play)
      video.removeEventListener("canplay", play)
      video.removeEventListener("playing", keepMusic)
      query.removeEventListener("change", syncSource)
      document.removeEventListener("visibilitychange", play)
      window.removeEventListener("pageshow", play)
    }
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden bg-black text-[#ffd913]">
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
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
