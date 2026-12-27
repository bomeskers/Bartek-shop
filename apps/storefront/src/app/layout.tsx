import { getRelease } from "@lib/content/releases"
import { getBaseURL } from "@lib/util/env"
import AnalyticsListener from "@modules/analytics/components/analytics-listener"
import CursorHydrationFix from "@modules/layout/components/cursor-hydration-fix"
import GoogleTagManager from "@modules/layout/components/google-tag-manager"
import PageTransition from "@modules/layout/components/page-transition"
import { PlayerProvider } from "@modules/music/player-context"
import PlayerControls from "@modules/music/components/player-bar"
import { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import "styles/globals.css"
import "styles/player.css"

const franklin = localFont({
  src: "../fonts/itc-franklin-gothic-std.otf",
  variable: "--font-franklin",
  display: "swap",
})

const obviously = localFont({
  src: [
    {
      path: "../fonts/obviously-regular.otf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/obviously-semibold.otf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/obviously-semibold.otf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/obviously-bold.otf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../fonts/obviously-bold.otf",
      weight: "800",
      style: "normal",
    },
    {
      path: "../fonts/obviously-condensed-italic.otf",
      weight: "400",
      style: "italic",
    },
    {
      path: "../fonts/obviously-condensed-bold-italic.otf",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-obviously",
  display: "swap",
  adjustFontFallback: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: "BARTEK | Fuzzrock from Amsterdam",
    template: "%s",
  },
  description:
    "Website for Amsterdam garage/noise rock band BARTEK. Music, shows, videos and merch.",
}

export const viewport: Viewport = {
  colorScheme: "only light",
}

async function MusicControls() {
  const initial = await getRelease("open-eyes")
  if (!initial) return null

  const alternative = initial.tracks[0]?.available
    ? null
    : await getRelease("summertime-in-the-sun")

  return <PlayerControls initial={initial} alternative={alternative} />
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-mode="dark"
      className={`${franklin.variable} ${obviously.variable} dark`}
    >
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
        <CursorHydrationFix />
      </head>
      <body className="bg-black font-sans text-[#f4f1ea]">
        <GoogleTagManager />
        <AnalyticsListener />
        <PlayerProvider>
          <main className="relative">
            <PageTransition>{props.children}</PageTransition>
          </main>
          <MusicControls />
        </PlayerProvider>
        <script
          id="home-stage-video-boot"
          dangerouslySetInnerHTML={{
            __html:
              '(function(){var v=document.getElementById("home-stage-video");if(!v)return;v.muted=true;v.defaultMuted=true;v.playsInline=true;var play=function(){if(document.visibilityState==="hidden")return;v.muted=true;var p=v.play();if(p&&p.catch)p.catch(function(){})};play();v.addEventListener("loadeddata",play);v.addEventListener("canplay",play);})();',
          }}
        />
      </body>
    </html>
  )
}
