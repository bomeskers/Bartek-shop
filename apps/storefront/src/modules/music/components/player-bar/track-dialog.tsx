import type { Release } from "@lib/content/releases"
import Modal from "@modules/common/components/modal"
import TrackList from "@modules/music/components/track-list"

export default function TrackDialog({
  release,
  close,
}: {
  release: Release
  close: () => void
}) {
  return (
    <Modal isOpen close={close} size="small">
      <Modal.Title>
        <h2 className="site-modal__heading">{release.title}</h2>
      </Modal.Title>
      <TrackList release={release} onSelect={close} />
    </Modal>
  )
}
