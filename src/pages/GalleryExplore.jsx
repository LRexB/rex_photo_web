import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useState, useEffect, useRef, useCallback } from 'react'
import { getGalleryPhotos, enrichPhotosWithExif } from '../utils/galleryUtils'
import PhotoLightbox from '../components/PhotoLightbox'
import PrintOrderModal from '../components/PrintOrderModal'
import './GalleryExplore.css'

function GalleryExplore({ galleries }) {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [currentGallery, setCurrentGallery] = useState(null)
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeIndex, setActiveIndex] = useState(0)
  const [selectedLightboxPhoto, setSelectedLightboxPhoto] = useState(null)
  const [orderPhoto, setOrderPhoto] = useState(null)

  const summaryText = (currentGallery?.summary ?? currentGallery?.description ?? '').trim()
  const detailsText = (currentGallery?.details || '').trim()
  const hasDescriptionSlide = Boolean(summaryText || detailsText)
  const slideOffset = hasDescriptionSlide ? 1 : 0
  const totalSlides = photos.length + slideOffset

  const scrollContainerRef = useRef(null)
  const slideRefs = useRef([])
  const isProgrammaticScroll = useRef(false)
  const touchStartX = useRef(null)
  const touchStartY = useRef(null)

  // 1. Resolve gallery and load photos with background EXIF streaming
  useEffect(() => {
    let abortExif = null
    let isMounted = true

    async function loadGalleryData() {
      // Find gallery across all categories
      let gallery = galleries.all?.find((g) => g.id === id) || null
      if (!gallery && galleries.latest) {
        gallery = galleries.latest.find((g) => g.id === id)
      }
      if (!gallery && galleries.recommended) {
        gallery = galleries.recommended.find((g) => g.id === id)
      }
      if (!gallery && galleries.popular) {
        gallery = galleries.popular.find((g) => g.id === id)
      }

      if (gallery) {
        setCurrentGallery(gallery)

        try {
          const galleryPhotos = await getGalleryPhotos(id)
          if (isMounted) {
            setPhotos(galleryPhotos)
            setLoading(false)

            // Stream EXIF in background
            abortExif = enrichPhotosWithExif(galleryPhotos, (updated) => {
              if (isMounted) {
                setPhotos(updated)
              }
            })
          }
        } catch (err) {
          console.error('Failed to load explore photos:', err)
          if (isMounted) {
            setPhotos([])
            setLoading(false)
          }
        }
      } else if (!galleries.all || galleries.all.length > 0) {
        // Only stop loading if galleries array has loaded and gallery still not found
        setLoading(false)
      }
    }

    loadGalleryData()

    return () => {
      isMounted = false
      if (abortExif) abortExif()
    }
  }, [id, galleries])

  // 2. Initial scroll to requested photo index (or description slide at 0)
  useEffect(() => {
    if (totalSlides === 0) return

    const photoParam = searchParams.get('photo')
    const initialPhotoParam = photoParam !== null ? parseInt(photoParam, 10) : NaN
    const targetIdx =
      !isNaN(initialPhotoParam) && initialPhotoParam >= 0 && initialPhotoParam < photos.length
        ? slideOffset + initialPhotoParam
        : 0

    setActiveIndex(targetIdx)

    // Allow DOM to layout then scroll
    const timer = setTimeout(() => {
      const targetElement = slideRefs.current[targetIdx]
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'auto' })
      }
    }, 60)

    return () => clearTimeout(timer)
  }, [totalSlides, photos.length, slideOffset, searchParams])

  // 3. Keep activeIndex accurately in sync with user scrolling (supports compact intro slide)
  useEffect(() => {
    if (totalSlides === 0 || !scrollContainerRef.current) return

    const container = scrollContainerRef.current
    const updateActiveSlide = () => {
      if (isProgrammaticScroll.current) return

      const scrollTop = container.scrollTop
      let closestIdx = 0
      let minDistance = Infinity

      for (let i = 0; i < totalSlides; i++) {
        const slide = slideRefs.current[i]
        if (!slide) continue
        const distance = Math.abs(slide.offsetTop - scrollTop)
        if (distance < minDistance) {
          minDistance = distance
          closestIdx = i
        }
      }

      setActiveIndex(closestIdx)
    }

    container.addEventListener('scroll', updateActiveSlide, { passive: true })
    window.addEventListener('resize', updateActiveSlide)

    return () => {
      container.removeEventListener('scroll', updateActiveSlide)
      window.removeEventListener('resize', updateActiveSlide)
    }
  }, [photos, hasDescriptionSlide, totalSlides])

  // 4. Smooth scroll to specific slide
  const scrollToSlide = useCallback(
    (index) => {
      if (index < 0 || index >= totalSlides) return
      const targetSlide = slideRefs.current[index]
      if (!targetSlide) return

      isProgrammaticScroll.current = true
      setActiveIndex(index)

      targetSlide.scrollIntoView({ behavior: 'auto' })

      setTimeout(() => {
        isProgrammaticScroll.current = false
      }, 700)
    },
    [totalSlides]
  )

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      scrollToSlide(activeIndex - 1)
    }
  }, [activeIndex, scrollToSlide])

  const handleNext = useCallback(() => {
    if (activeIndex < totalSlides - 1) {
      scrollToSlide(activeIndex + 1)
    }
  }, [activeIndex, totalSlides, scrollToSlide])

  const handleReturn = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/')
    }
  }, [navigate])

  const handleGoToRegularGallery = useCallback(() => {
    navigate(`/gallery/${id}?skipRedirect=1`)
  }, [navigate, id])

  // 5. Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't intercept if lightbox or order modal is open
      if (selectedLightboxPhoto || orderPhoto) return

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault()
        handleNext()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        handlePrev()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        handleReturn()
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault()
        handleGoToRegularGallery()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleNext, handlePrev, handleReturn, handleGoToRegularGallery, selectedLightboxPhoto, orderPhoto])

  // 6. Touch swipe support for horizontal gestures
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || touchStartY.current === null) return
    const diffX = touchStartX.current - e.changedTouches[0].clientX
    const diffY = touchStartY.current - e.changedTouches[0].clientY
    const swipeThreshold = 50

    // Only handle horizontal swipes if horizontal motion dominates
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > swipeThreshold) {
      if (diffX > 0) {
        handleNext()
      } else {
        handlePrev()
      }
    }

    touchStartX.current = null
    touchStartY.current = null
  }

  // Loading state
  if (loading) {
    return (
      <div className="explore-loading-screen">
        <div className="explore-spinner" />
        <p>Loading full page gallery...</p>
      </div>
    )
  }

  // Not found state
  if (!currentGallery) {
    return (
      <div className="explore-error-screen">
        <h2>Gallery Not Found</h2>
        <p>The requested gallery could not be located.</p>
        <button className="explore-action-btn" onClick={() => navigate('/')}>
          ← Return to Home
        </button>
      </div>
    )
  }

  const progressPercent = totalSlides > 0 ? ((activeIndex + 1) / totalSlides) * 100 : 0
  const introBackdropSrc =
    photos[0]?.fullsize || photos[0]?.featured || photos[0]?.thumbnail || currentGallery.thumbnail
  const activePhotoNumber = activeIndex - slideOffset + 1
  const counterLabel =
    hasDescriptionSlide && activeIndex === 0
      ? 'About'
      : photos.length > 0
        ? `${activePhotoNumber} of ${photos.length}`
        : '0 of 0'

  return (
    <div
      className="gallery-explore-container"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Floating Minimal HUD */}
      <header className="explore-top-hud">
        {/* Top Progress Line */}
        <div
          className="explore-progress-bar"
          style={{ width: `${progressPercent}%` }}
          aria-hidden="true"
        />

        <div className="explore-hud-content">
          {/* Left: Return Button */}
          <div className="explore-hud-left">
            <button
              className="explore-hud-btn explore-hud-return"
              onClick={handleReturn}
              title="Return to previous page (Esc)"
              aria-label="Return to previous page"
            >
              <span className="btn-icon">←</span>
              <span className="btn-label">Return</span>
            </button>
          </div>

          {/* Center: Gallery Title & Progress */}
          <div className="explore-hud-center">
            <span className="explore-gallery-name">{currentGallery.name}</span>
            <span className="explore-divider">•</span>
            <span className="explore-counter-pill">
              {counterLabel}
            </span>
          </div>

          {/* Right: Regular Gallery Display Button */}
          {/*}
          <div className="explore-hud-right">
            <button
              className="explore-hud-btn explore-hud-regular"
              onClick={handleGoToRegularGallery}
              title="Go to regular grid display (G)"
              aria-label="Go to regular gallery display"
            >
              <span className="btn-icon">▦</span>
              <span className="btn-label">Details View</span>
            </button>
          </div>
          */}
        </div>
      </header>

      {/* Floating Back & Forward Navigation Controls */}
      {/* Navigation arrows removed for cleaner vertical scrolling */}

      {/* Scrolling Minimal Full Page Scroller */}
      <main ref={scrollContainerRef} className="explore-scroll-feed">
        {hasDescriptionSlide && (
          <section
            key="gallery-description-slide"
            ref={(el) => (slideRefs.current[0] = el)}
            data-index={0}
            className={`explore-photo-slide explore-description-slide ${activeIndex === 0 ? 'is-active-slide' : ''}`}
          >
            {introBackdropSrc && (
              <div
                className="explore-slide-backdrop"
                style={{ backgroundImage: `url(${introBackdropSrc})` }}
                aria-hidden="true"
              />
            )}
            <div className="explore-slide-vignette" aria-hidden="true" />

            <div className="explore-slide-stage">
              <div className={`explore-description-card${detailsText ? ' has-details' : ''}`}>
                {summaryText && (
                  <p className="explore-description-text explore-description-summary">{summaryText}</p>
                )}
                {detailsText && (
                  <p className="explore-description-text explore-description-details">{detailsText}</p>
                )}
              </div>
            </div>
          </section>
        )}

        {photos.map((photo, index) => {
          const slideIndex = slideOffset + index
          const photoSrc = photo.fullsize || photo.featured || photo.thumbnail
          const isCurrent = slideIndex === activeIndex

          return (
            <section
              key={photo.id || photo.filename || index}
              ref={(el) => (slideRefs.current[slideIndex] = el)}
              data-index={slideIndex}
              className={`explore-photo-slide ${isCurrent ? 'is-active-slide' : ''}`}
            >
              {/* Softened Ambient Background of this Photo */}
              <div
                className="explore-slide-backdrop"
                style={{ backgroundImage: `url(${photoSrc})` }}
                aria-hidden="true"
              />
              <div className="explore-slide-vignette" aria-hidden="true" />

              {/* Main Photo Showcase */}
              <div className="explore-slide-stage">
                <div
                  className="explore-image-frame"
                  onClick={() => setSelectedLightboxPhoto(photo)}
                  title="Click to view full-resolution lightbox"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSelectedLightboxPhoto(photo)
                    }
                  }}
                  aria-label={`Photo ${index + 1}: ${photo.title || 'Untitled'} - Click to expand`}
                >
                  <img
                    src={photoSrc}
                    alt={photo.title || `${currentGallery.name} photo ${index + 1}`}
                    className="explore-photo-img"
                    loading={Math.abs(slideIndex - activeIndex) <= 1 ? 'eager' : 'lazy'}
                    onError={(e) => {
                      if (photo.raw && e.target.src !== photo.raw) {
                        e.target.src = photo.raw
                      } else if (photo.thumbnail && e.target.src !== photo.thumbnail) {
                        e.target.src = photo.thumbnail
                      }
                    }}
                  />
                  <div className="explore-image-expand-hint" aria-hidden="true">
                    <span>⤢ Expand</span>
                  </div>
                </div>

                {/* Minimal Caption & Metadata Bar */}
                <div className="explore-slide-caption">
                  <div className="explore-caption-left">
                    <h2 className="explore-photo-title">
                      {photo.title || `Photo ${index + 1}`}
                    </h2>
                    {photo.metadata?.date && (
                      <span className="explore-photo-date">{photo.metadata.date}</span>
                    )}
                  </div>

                  {/* Camera EXIF Pills */}
                  {photo.metadata && (photo.metadata.camera || photo.metadata.fStop || photo.metadata.iso) && (
                    <div className="explore-meta-pills">
                      {photo.metadata.camera && (
                        <span className="explore-pill">{photo.metadata.camera}</span>
                      )}
                      {photo.metadata.fStop && (
                        <span className="explore-pill">
                          ƒ/{photo.metadata.fStop.replace(/^[fF]\/?/, '')}
                        </span>
                      )}
                      {photo.metadata.shutter && (
                        <span className="explore-pill">{photo.metadata.shutter}</span>
                      )}
                      {photo.metadata.iso && (
                        <span className="explore-pill">ISO {photo.metadata.iso}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )
        })}
      </main>
      {/* Scroll reminder: show on first photo */}
      {activeIndex === 0 && (
        <div className="scroll-reminder" aria-hidden="true">
          <span className="scroll-arrow">⬇️</span>
          <span className="scroll-text">Scroll for more</span>
        </div>
      )}

      {/* Optional Lightbox for Full-Resolution Viewing */}
      {selectedLightboxPhoto && (
        <PhotoLightbox
          photo={selectedLightboxPhoto}
          photos={photos}
          isOrderOpen={Boolean(orderPhoto)}
          onOrderPrint={(photo) => setOrderPhoto(photo)}
          onClose={() => setSelectedLightboxPhoto(null)}
          onNext={() => {
            const idx = photos.findIndex((p) => p.id === selectedLightboxPhoto.id)
            if (idx < photos.length - 1) {
              setSelectedLightboxPhoto(photos[idx + 1])
            }
          }}
          onPrev={() => {
            const idx = photos.findIndex((p) => p.id === selectedLightboxPhoto.id)
            if (idx > 0) {
              setSelectedLightboxPhoto(photos[idx - 1])
            }
          }}
        />
      )}

      {/* Print Order Inquiry Modal */}
      {orderPhoto && (
        <PrintOrderModal
          photo={orderPhoto}
          galleryName={currentGallery.name}
          onClose={() => setOrderPhoto(null)}
        />
      )}
    </div>
  )
}

export default GalleryExplore
