export type ShowMedia = {
  image?: string
  collage?: string[]
}

// Keyed by Bandsintown event id.
// `image` is one venue photo for an upcoming show.
// `collage` is the set of photos for a past show.
export const SHOW_MEDIA: Record<string, ShowMedia> = {}
