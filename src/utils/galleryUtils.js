import { parse } from 'exifr'
import { IMAGE_BASE_URL, TRANSFORMS_ENABLED, IMAGE_TRANSFORMS } from '../config/imageConfig'

let galleryManifestCache = null

/**
 * Build a properly encoded URL for a photo hosted on R2.
 * When a Cloudflare Image Transform is specified and transforms are enabled,
 * the URL uses the /cdn-cgi/image/ prefix for on-the-fly optimization.
 *
 * @param {string} galleryId - Gallery directory name
 * @param {string} filename - Image filename
 * @param {string} [transform] - Optional Cloudflare transform params (e.g. 'width=400,quality=80,format=auto')
 * @returns {string} Fully encoded image URL
 */
function buildPhotoUrl(galleryId, filename, transform) {
  const encodedGallery = encodeURIComponent(galleryId)
  const encodedFile = encodeURIComponent(filename)
  const rawPath = `/photos/${encodedGallery}/${encodedFile}`

  if (transform && TRANSFORMS_ENABLED) {
    return `${IMAGE_BASE_URL}/cdn-cgi/image/${transform}${rawPath}`
  }

  return `${IMAGE_BASE_URL}${rawPath}`
}

const EXIF_TAGS_TO_PICK = [
  'DateTimeOriginal',
  'CreateDate',
  'ModifyDate',
  'DateTimeDigitized',
  'MetadataDate',
  'Make',
  'Model',
  'LensModel',
  'Lens',
  'FNumber',
  'ApertureValue',
  'ExposureTime',
  'ShutterSpeedValue',
  'PhotographicSensitivity',
  'ISOSpeedRatings',
  'ISO',
  'ISOSpeed'
]

function pickFirstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '')
}

function formatMetadataDate(rawDate) {
  if (!rawDate) {
    return 'Unknown'
  }

  const parsedDate = rawDate instanceof Date ? rawDate : new Date(rawDate)
  if (Number.isNaN(parsedDate.getTime())) {
    return 'Unknown'
  }

  return parsedDate.toLocaleDateString()
}

function formatCameraName(make, model) {
  const parts = [make, model]
    .filter(Boolean)
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 0) {
    return 'Unknown'
  }

  if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
    return parts[0]
  }

  return parts.join(' ')
}

function formatAperture(fNumber, apertureValue) {
  const aperture = pickFirstDefined(fNumber, apertureValue)
  if (typeof aperture !== 'number' || Number.isNaN(aperture)) {
    return 'Unknown'
  }

  return `f/${Number(aperture.toFixed(1))}`
}

function formatShutterSpeed(exposureTime, shutterSpeedValue) {
  if (typeof exposureTime === 'number' && Number.isFinite(exposureTime) && exposureTime > 0) {
    if (exposureTime >= 1) {
      return `${Number(exposureTime.toFixed(1))}s`
    }

    return `1/${Math.round(1 / exposureTime)}s`
  }

  if (typeof shutterSpeedValue === 'number' && Number.isFinite(shutterSpeedValue)) {
    const derivedExposureTime = 2 ** (-shutterSpeedValue)
    if (derivedExposureTime > 0) {
      return `1/${Math.round(1 / derivedExposureTime)}s`
    }
  }

  return 'Unknown'
}

function normalizePhotoMetadata(exifData) {
  if (!exifData) {
    return {
      date: 'Unknown',
      camera: 'Unknown',
      fStop: 'Unknown',
      shutter: 'Unknown',
      iso: 'Unknown'
    }
  }

  const captureDate = pickFirstDefined(
    exifData.DateTimeOriginal,
    exifData.CreateDate,
    exifData.DateTimeDigitized,
    exifData.ModifyDate,
    exifData.MetadataDate
  )
  const isoValue = pickFirstDefined(
    exifData.PhotographicSensitivity,
    exifData.ISOSpeedRatings,
    exifData.ISO,
    exifData.ISOSpeed
  )

  return {
    date: formatMetadataDate(captureDate),
    camera: formatCameraName(exifData.Make, exifData.Model),
    fStop: formatAperture(exifData.FNumber, exifData.ApertureValue),
    shutter: formatShutterSpeed(exifData.ExposureTime, exifData.ShutterSpeedValue),
    iso: isoValue ? isoValue.toString() : 'Unknown'
  }
}

function normalizeGalleryTags(tags) {
  if (!Array.isArray(tags)) {
    return []
  }

  return Array.from(
    new Set(
      tags
        .filter(Boolean)
        .map((tag) => tag.toString().trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean)
    )
  )
}

async function loadGalleryManifest() {
  if (galleryManifestCache) {
    return galleryManifestCache
  }

  try {
    const cacheBuster = `_cb=${Date.now()}`
    const response = await fetch(
      `${IMAGE_BASE_URL}/photos/gallery-manifest.json?${cacheBuster}`,
      { cache: 'no-store' }
    )
    if (!response.ok) {
      throw new Error(`Manifest request failed: ${response.status}`)
    }

    const manifest = await response.json()
    galleryManifestCache = manifest
    return manifest
  } catch (error) {
    console.warn('Remote gallery manifest unavailable, attempting local fallback:', error.message)
    try {
      const localResponse = await fetch('/photos/gallery-manifest.json')
      if (localResponse.ok) {
        const localManifest = await localResponse.json()
        galleryManifestCache = localManifest
        return localManifest
      }
    } catch {
      // Local fallback unavailable
    }
    // Do NOT cache failures — allow retries on next call
    return { galleries: [] }
  }
}

/**
 * Parse a gallery directory name in various date formats
 * @param {string} dirName - Directory name to parse
 * @returns {object} Parsed gallery information
 */
export function parseGalleryName(dirName) {
  // Try YYYY_MM_DD_JobName format first
  let match = dirName.match(/^(\d{4})_(\d{2})_(\d{2})_(.+)$/)
  
  if (match) {
    const [, year, month, day, jobName] = match
    return {
      date: `${year}-${month}-${day}`,
      jobName: jobName,
      displayName: jobName.replace(/_/g, ' '),
      id: dirName
    }
  }
  
  // Try YY_MM_DD_JobName format (like 25_08_22EveningShots)
  match = dirName.match(/^(\d{2})_(\d{2})_(\d{2})(.+)$/)
  if (match) {
    const [, yearShort, month, day, jobName] = match
    // Assume 20xx for years 00-99
    const year = yearShort.length === 2 ? `20${yearShort}` : yearShort
    return {
      date: `${year}-${month}-${day}`,
      jobName: jobName,
      displayName: jobName.replace(/_/g, ' '),
      id: dirName
    }
  }
  
  // Fallback: no date parsing, just use the name
  return {
    date: new Date().toISOString().split('T')[0], // Today's date as fallback
    jobName: dirName,
    displayName: dirName.replace(/_/g, ' '),
    id: dirName
  }
}

/**
 * Parse a photo filename in various formats
 * @param {string} fileName - File name to parse
 * @returns {object} Parsed photo information
 */
export function parsePhotoFilename(fileName) {
  // Try the standard pattern first: AAAANNNN.ext or AAAANNNNTTTT.ext
  let match = fileName.match(/^([a-zA-Z0-9\-_]*?)(\d{0,8})(.*?)\.([a-zA-Z0-9]+)$/)
  
  if (match) {
    const [, prefix, number, title, ext] = match
    return {
      filename: fileName,
      prefix: prefix,
      number: number,
      title: title || 'Untitled',
      extension: ext,
      displayTitle: title && title.length > 0 ? title.replace(/_/g, ' ') : fileName
    }
  }
  
  // Fallback: just extract extension and use filename as title
  match = fileName.match(/^(.+)\.([a-zA-Z0-9]+)$/)
  if (match) {
    const [, name, ext] = match
    return {
      filename: fileName,
      prefix: '',
      number: '',
      title: name,
      extension: ext,
      displayTitle: name
    }
  }
  
  // If nothing matches, return basic info
  return {
    filename: fileName,
    prefix: '',
    number: '',
    title: fileName,
    extension: '',
    displayTitle: fileName
  }
}

/**
 * Sort galleries by date in descending order (most recent first)
 * @param {array} galleries - Array of gallery objects
 * @returns {array} Sorted galleries
 */
export function sortGalleriesByDate(galleries) {
  return [...galleries].sort((a, b) => {
    return new Date(b.date) - new Date(a.date)
  })
}

/**
 * Filter galleries by date range
 * @param {array} galleries - Array of gallery objects
 * @param {string} startDate - Start date in YYYY-MM-DD format
 * @param {string} endDate - End date in YYYY-MM-DD format
 * @returns {array} Filtered galleries
 */
export function filterGalleriesByDateRange(galleries, startDate, endDate) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  
  return galleries.filter(gallery => {
    const galleryDate = new Date(gallery.date)
    return galleryDate >= start && galleryDate <= end
  })
}

/**
 * Extract EXIF metadata from an image (requires EXIF library)
 * This is a placeholder for future implementation
 * @param {File} imageFile - Image file object
 * @returns {Promise<object>} Metadata object
 */
export async function extractImageMetadata(imageFile) {
  // This would use a library like exifjs to extract metadata
  // For now, returning mock data
  return {
    date: new Date().toISOString(),
    camera: 'Unknown',
    fStop: 'f/Unknown',
    shutter: 'Unknown',
    iso: 'Unknown'
  }
}

/**
 * Format date for display
 * @param {string} dateString - ISO date string
 * @returns {string} Formatted date
 */
export function formatDate(dateString) {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

/**
 * Scan for galleries by checking for description.txt files
 * @returns {Promise<array>} Array of gallery objects
 */
export async function scanGalleries() {
  const galleries = []

  const manifest = await loadGalleryManifest()
  const galleryItems = Array.isArray(manifest.galleries) ? manifest.galleries : []

  for (const gallery of galleryItems) {
    const id = gallery.id
    if (!id) {
      continue
    }

    try {
      const parsed = parseGalleryName(id)
      if (parsed) {
        // Build up to 4 thumbnails for the 2x2 collage card (and keep first as primary thumbnail)
        let thumbnail = '/images/default-thumbnail.jpg'
        const photos = Array.isArray(gallery.photos) ? gallery.photos : []
        const thumbnails = photos
          .slice(0, 4)
          .map((filename) => buildPhotoUrl(id, filename, IMAGE_TRANSFORMS.galleryCard))
        if (thumbnails.length > 0) {
          thumbnail = thumbnails[0]
        }

        const summary = (gallery.summary ?? gallery.description ?? '').trim()
        const details = (gallery.details || '').trim()

        galleries.push({
          id,
          date: parsed.date,
          name: parsed.displayName,
          description: summary,
          summary,
          details,
          tags: normalizeGalleryTags(gallery.tags),
          thumbnail,
          thumbnails,
          photos,
          photoCount: photos.length
        })
      }
    } catch (error) {
      // Gallery doesn't exist or can't be accessed, skip it
      console.log(`Gallery ${id} not found, skipping`)
    }
  }

  return sortGalleriesByDate(galleries)
}

/**
 * Get photos for a specific gallery.
 * Returns the photo list immediately from the manifest (no network wait).
 * @param {string} galleryId - Gallery ID
 * @returns {Promise<array>} Array of photo objects
 */
export async function getGalleryPhotos(galleryId) {
  const manifest = await loadGalleryManifest()
  const gallery = Array.isArray(manifest.galleries)
    ? manifest.galleries.find((item) => item.id === galleryId)
    : null

  const potentialFiles = Array.isArray(gallery?.photos) ? gallery.photos : []

  // Build photo list directly from the manifest — no image fetching
  return potentialFiles.map((filename) => {
    const parsed = parsePhotoFilename(filename)
    const encodedGallery = encodeURIComponent(galleryId)
    const encodedFile = encodeURIComponent(filename)
    const localPath = `/photos/${encodedGallery}/${encodedFile}`

    return {
      id: parsed.number || filename.replace(/\./g, '_').replace(/\s/g, '_'),
      filename,
      title: parsed.displayTitle,
      thumbnail: buildPhotoUrl(galleryId, filename, IMAGE_TRANSFORMS.gridThumbnail),
      featured: buildPhotoUrl(galleryId, filename, IMAGE_TRANSFORMS.featured || IMAGE_TRANSFORMS.lightbox),
      fullsize: buildPhotoUrl(galleryId, filename, IMAGE_TRANSFORMS.lightbox),
      raw: buildPhotoUrl(galleryId, filename),
      localPath,
      metadata: normalizePhotoMetadata(null)
    }
  })
}

/**
 * Enrich photos with EXIF metadata in the background.
 * Uses Range requests to fetch only the first 64 KB of each image
 * (enough for EXIF headers) instead of downloading the full file.
 * Calls onUpdate after each photo's metadata is extracted so the
 * UI can progressively update.
 *
 * @param {array} photos - Array of photo objects from getGalleryPhotos
 * @param {function} onUpdate - Callback receiving the updated photos array
 * @returns {function} Abort function to cancel pending fetches
 */
export function enrichPhotosWithExif(photos, onUpdate) {
  const controller = new AbortController()

  async function loadExif() {
    for (const photo of photos) {
      if (controller.signal.aborted) break

      try {
        // Only fetch the first 64 KB — EXIF lives in the file header
        let response
        try {
          response = await fetch(photo.raw, {
            headers: { Range: 'bytes=0-65535' },
            signal: controller.signal
          })
          if (!response.ok && response.status !== 206) {
            throw new Error(`HTTP ${response.status}`)
          }
        } catch (fetchErr) {
          // If remote fetch fails (e.g. CORS on localhost), try local path
          if (photo.localPath) {
            response = await fetch(photo.localPath, {
              headers: { Range: 'bytes=0-65535' },
              signal: controller.signal
            })
          } else {
            throw fetchErr
          }
        }

        if (response && (response.ok || response.status === 206)) {
          const imageBlob = await response.blob()
          const exifData = await parse(imageBlob, {
            xmp: true,
            pick: EXIF_TAGS_TO_PICK
          })

          if (exifData) {
            photo.metadata = normalizePhotoMetadata(exifData)
            onUpdate([...photos])
          }
        }
      } catch (exifError) {
        if (exifError.name !== 'AbortError') {
          console.log(`Could not extract EXIF from ${photo.filename}:`, exifError.message)
        }
      }
    }
  }

  loadExif()

  return () => controller.abort()
}

export default {
  parseGalleryName,
  parsePhotoFilename,
  sortGalleriesByDate,
  filterGalleriesByDateRange,
  formatDate
}
