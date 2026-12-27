import { Metadata } from "next"

import { VIDEOS } from "@lib/content/bartek"
import VideoStage from "@modules/videos/components/video-stage"

export const metadata: Metadata = {
  title: "Videos",
  description:
    "BARTEK videos: Sunken Eyes, 22, Beach, 3voor12 and Nothing.",
}

export default function VideosPage() {
  return <VideoStage videos={VIDEOS} />
}
