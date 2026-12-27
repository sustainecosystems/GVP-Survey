import { useEffect } from 'react'
import { createPortal } from 'react-dom'

/**
 * How many overlays are open. Nested ones (the picker over a dialog) must not
 * unlock the page when only the top one closes.
 */
let open = 0
let restore = null

function lock() {
  if (open++ > 0) return
  const body = document.body
  // The scrollbar disappears with the scrolling, so put its width back as
  // padding — otherwise the page jumps sideways as the overlay appears.
  const gap = window.innerWidth - document.documentElement.clientWidth
  restore = { overflow: body.style.overflow, paddingRight: body.style.paddingRight }
  body.style.overflow = 'hidden'
  if (gap > 0) body.style.paddingRight = `${gap}px`
}

function unlock() {
  if (--open > 0) return
  open = 0
  if (!restore) return
  document.body.style.overflow = restore.overflow
  document.body.style.paddingRight = restore.paddingRight
  restore = null
}

/**
 * Renders into <body>, so overlays are never trapped inside a card, and holds
 * the page still underneath while it is up.
 *
 * A card's entrance animation creates its own stacking context, which would
 * otherwise hold the picker and the dialogs underneath the sticky header,
 * however high their z-index.
 */
export default function Portal({ children }) {
  useEffect(() => {
    lock()
    return unlock
  }, [])

  return createPortal(children, document.body)
}
