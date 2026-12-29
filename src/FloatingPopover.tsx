import { useLayoutEffect, useRef, type ComponentProps, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { placePopup, type PopupAnchor } from './layoutHelpers'

type Props = ComponentProps<'section'> & { anchor: PopupAnchor; popupRef: RefObject<HTMLElement | null> }

/** Flytande ruta som alltid placeras så att hela innehållet ryms i fönstret. */
export function FloatingPopover({ anchor, popupRef, ...props }: Props) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    popupRef.current = element
    const place = () => {
      const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight }
      const position = placePopup(anchor, { width: element.offsetWidth, height: element.offsetHeight }, viewport)
      element.style.left = `${position.left}px`
      element.style.top = `${position.top}px`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(element)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      popupRef.current = null
    }
  }, [anchor, popupRef])

  return createPortal(<section {...props} ref={ref} />, document.body)
}
