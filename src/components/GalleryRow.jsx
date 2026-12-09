import { useRef, useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import GalleryCard from './GalleryCard'
import './GalleryRow.css'

function GalleryRow({ title, galleries, actionLabel, onAction, layout = 'row' }) {
  const scrollContainerRef = useRef(null)
  const navigate = useNavigate()
  const isGrid = layout === 'grid'
  const [canScrollUp, setCanScrollUp] = useState(false)
  const [canScrollDown, setCanScrollDown] = useState(false)

  const updateVerticalScrollState = useCallback(() => {
    const container = scrollContainerRef.current
    if (!isGrid || !container) {
      return
    }

    const { scrollTop, scrollHeight, clientHeight } = container
    setCanScrollUp(scrollTop > 2)
    setCanScrollDown(scrollTop + clientHeight < scrollHeight - 2)
  }, [isGrid])

  useEffect(() => {
    if (!isGrid) {
      return
    }

    const container = scrollContainerRef.current
    if (!container) {
      return
    }

    updateVerticalScrollState()
    container.addEventListener('scroll', updateVerticalScrollState, { passive: true })
    window.addEventListener('resize', updateVerticalScrollState)

    return () => {
      container.removeEventListener('scroll', updateVerticalScrollState)
      window.removeEventListener('resize', updateVerticalScrollState)
    }
  }, [isGrid, galleries, updateVerticalScrollState])

  const scroll = (direction) => {
    const container = scrollContainerRef.current
    if (!container) {
      return
    }

    const cards = Array.from(container.querySelectorAll('.gallery-card'))
    if (cards.length === 0) {
      return
    }

    const styles = window.getComputedStyle(container)

    if (isGrid) {
      const current = container.scrollTop
      const cardHeight = cards[0].getBoundingClientRect().height
      const rowGapValue = parseFloat(styles.rowGap || styles.gap || '0')
      const step = cardHeight + (Number.isFinite(rowGapValue) ? rowGapValue : 0)
      const delta = direction === 'down' ? step : -step
      const maxTop = Math.max(0, container.scrollHeight - container.clientHeight)
      const target = Math.min(maxTop, Math.max(0, current + delta))

      container.scrollTo({
        top: target,
        behavior: 'smooth'
      })
      return
    }

    const current = container.scrollLeft
    const cardWidth = cards[0].getBoundingClientRect().width
    const gapValue = parseFloat(styles.gap || styles.columnGap || '0')
    const step = cardWidth + (Number.isFinite(gapValue) ? gapValue : 0)
    const delta = direction === 'right' ? step : -step
    const target = Math.max(0, current + delta)

    container.scrollTo({
      left: target,
      behavior: 'smooth'
    })
  }

  if (!galleries || galleries.length === 0) {
    return null
  }

  return (
    <div className={`gallery-row${isGrid ? ' gallery-row-grid' : ''}`}>
      <div className="gallery-row-header">
        <h2 className="gallery-row-title">{title}</h2>
        <div className="gallery-row-header-controls">
          {actionLabel && onAction ? (
            <button className="gallery-row-action" onClick={onAction}>
              {actionLabel}
            </button>
          ) : null}
          {isGrid && (canScrollUp || canScrollDown) ? (
            <div className="gallery-grid-scroll-controls">
              <button
                className="scroll-button scroll-up"
                onClick={() => scroll('up')}
                disabled={!canScrollUp}
                aria-label="Scroll up"
              >
                ↑
              </button>
              <button
                className="scroll-button scroll-down"
                onClick={() => scroll('down')}
                disabled={!canScrollDown}
                aria-label="Scroll down"
              >
                ↓
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {isGrid ? (
        <div className="gallery-grid-stage">
          <div className="gallery-grid-container" ref={scrollContainerRef}>
            {galleries.map((gallery) => (
              <GalleryCard
                key={gallery.id}
                gallery={gallery}
                showDescription
                onClick={() => navigate(`/gallery/${gallery.id}`)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="gallery-row-wrapper">
          <button
            className="scroll-button scroll-left"
            onClick={() => scroll('left')}
            aria-label="Scroll left"
          >
            ←
          </button>

          <div className="gallery-row-container" ref={scrollContainerRef}>
            {galleries.map((gallery) => (
              <GalleryCard
                key={gallery.id}
                gallery={gallery}
                onClick={() => navigate(`/gallery/${gallery.id}`)}
              />
            ))}
          </div>

          <button
            className="scroll-button scroll-right"
            onClick={() => scroll('right')}
            aria-label="Scroll right"
          >
            →
          </button>
        </div>
      )}
    </div>
  )
}

export default GalleryRow
