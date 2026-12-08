import './GalleryCard.css'

const FALLBACK_SVG =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"%3E%3Crect fill="%23333" width="300" height="300"/%3E%3Ctext x="50%25" y="50%25" font-size="14" fill="%23666" text-anchor="middle" dy=".3em"%3ENo Image%3C/text%3E%3C/svg%3E'

function GalleryCard({ gallery, onClick, showDescription = false }) {
  const collageImages =
    Array.isArray(gallery.thumbnails) && gallery.thumbnails.length > 0
      ? gallery.thumbnails.slice(0, 4)
      : [gallery.thumbnail]

  const isCollage = collageImages.length > 1

  return (
    <button
      className={`gallery-card${showDescription ? ' gallery-card-detailed' : ''}`}
      onClick={onClick}
    >
      <div className="gallery-card-image">
        {isCollage ? (
          <div className={`gallery-card-collage count-${collageImages.length}`}>
            {collageImages.map((src, index) => (
              <div key={`${gallery.id}-thumb-${index}`} className="gallery-card-quadrant">
                <img
                  src={src}
                  alt={`${gallery.name} preview ${index + 1}`}
                  loading="lazy"
                  onError={(e) => {
                    e.target.src = FALLBACK_SVG
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <img
            src={collageImages[0]}
            alt={gallery.name}
            loading="lazy"
            onError={(e) => {
              e.target.src = FALLBACK_SVG
            }}
          />
        )}
      </div>
      <div className="gallery-card-content">
        <h3 className="gallery-card-title">{gallery.name}</h3>
        {showDescription ? (
          (gallery.summary || gallery.description) ? (
            <p className="gallery-card-description">{gallery.summary || gallery.description}</p>
          ) : null
        ) : (
          <p className="gallery-card-date">{new Date(gallery.date + 'T00:00:00').toLocaleDateString()}</p>
        )}
      </div>
    </button>
  )
}

export default GalleryCard
