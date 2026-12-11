import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Header from '../components/Header'
import PhotoGrid from '../components/PhotoGrid'
import PhotoLightbox from '../components/PhotoLightbox'
import PrintOrderModal from '../components/PrintOrderModal'
import Footer from '../components/Footer'
import { getGalleryPhotos, enrichPhotosWithExif } from '../utils/galleryUtils'
import { isGalleryForSale } from '../config/orderConfig'
import './GalleryDetail.css'

function GalleryDetail({ galleries }) {
  const { id } = useParams()
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [currentGallery, setCurrentGallery] = useState(null)
  const [photos, setPhotos] = useState([])
  const [selectedPhoto, setSelectedPhoto] = useState(null)
  const [orderPhoto, setOrderPhoto] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let abortExif = null

    async function loadGallery() {
      // Find the gallery from all categories
      let gallery = galleries.all?.find(g => g.id === id) || null

      if (!gallery && galleries.latest) {
        gallery = galleries.latest.find(g => g.id === id)
      }
      if (!gallery && galleries.recommended) {
        gallery = galleries.recommended.find(g => g.id === id)
      }
      if (!gallery && galleries.popular) {
        gallery = galleries.popular.find(g => g.id === id)
      }

      if (gallery) {
        setCurrentGallery(gallery);
        if (!searchParams.get('skipRedirect')) {
          navigate(`/gallery/${id}/explore`, { replace: true });
        }
      } else {
        setCurrentGallery(null);
      }

      // Load photos instantly from manifest (no image fetching)
      try {
        const galleryPhotos = await getGalleryPhotos(id)
        setPhotos(galleryPhotos)

        // Stream EXIF metadata in the background
        abortExif = enrichPhotosWithExif(galleryPhotos, (updated) => {
          setPhotos(updated)
        })
      } catch (error) {
        console.error('Error loading photos:', error)
        setPhotos([])
      }


      setLoading(false)
    }

    loadGallery()

    return () => {
      if (abortExif) abortExif()
    }
  }, [id, galleries])

  if (loading) {
    return (
      <>
        <Header />
        <div className="gallery-detail-loading">
          <p>Loading gallery...</p>
        </div>
        <Footer />
      </>
    );
  }






  if (!currentGallery) {
    return (
      <>
        <Header />
        <div className="gallery-detail-container">
          <div className="gallery-detail-error">
            <p>Gallery not found</p>
            <button onClick={() => navigate('/')} className="back-button">
              ← Back to Home
            </button>
          </div>
        </div>
        <Footer />
      </>
    )
  }

  const canOrderPrints = isGalleryForSale(currentGallery)

  return (
    <div className="gallery-detail-page">
      <Header />

      <main className="gallery-detail-main">
        <div className="container">
          <div className="gallery-detail-top-nav">
            <button onClick={() => navigate('/')} className="back-button">
              ← Back to Home
            </button>
            <button
              onClick={() => navigate(`/gallery/${currentGallery.id}/explore`)}
              className="explore-mode-button"
            >
              ✦ Full Page Explore View →
            </button>
          </div>

          <div className="gallery-header">
            <h1>{currentGallery.name}</h1>
            <p className="gallery-date">{new Date(currentGallery.date + 'T00:00:00').toLocaleDateString()}</p>
          </div>

          {(currentGallery.summary || currentGallery.description || currentGallery.details) && (
            <div className="gallery-description">
              {(currentGallery.summary || currentGallery.description) && (
                <p>{currentGallery.summary || currentGallery.description}</p>
              )}
              {currentGallery.details && (
                <p>{currentGallery.details}</p>
              )}
            </div>
          )}

          <PhotoGrid
            photos={photos}
            onPhotoClick={setSelectedPhoto}
          />
        </div>
      </main>

      {selectedPhoto && (
        <PhotoLightbox
          photo={selectedPhoto}
          photos={photos}
          isOrderOpen={Boolean(orderPhoto)}
          onOrderPrint={canOrderPrints ? (photo) => setOrderPhoto(photo) : undefined}
          onClose={() => setSelectedPhoto(null)}
          onNext={() => {
            const currentIndex = photos.findIndex(p => p.id === selectedPhoto.id)
            if (currentIndex < photos.length - 1) {
              setSelectedPhoto(photos[currentIndex + 1])
            }
          }}
          onPrev={() => {
            const currentIndex = photos.findIndex(p => p.id === selectedPhoto.id)
            if (currentIndex > 0) {
              setSelectedPhoto(photos[currentIndex - 1])
            }
          }}
        />
      )}

      {canOrderPrints && orderPhoto && (
        <PrintOrderModal
          photo={orderPhoto}
          galleryName={currentGallery.name}
          onClose={() => setOrderPhoto(null)}
        />
      )}

      <Footer />
    </div>
  )
}

export default GalleryDetail
