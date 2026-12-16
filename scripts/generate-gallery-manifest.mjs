import fs from 'node:fs/promises'
import path from 'node:path'

const projectRoot = process.cwd()
const photosDir = path.join(projectRoot, 'public', 'photos')
const manifestPath = path.join(photosDir, 'gallery-manifest.json')

const IMAGE_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.tif', '.tiff', '.heic', '.heif'
])

async function fileExists(filePath) {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

function joinCleanedLines(lines) {
  let start = 0
  let end = lines.length - 1

  while (start <= end && lines[start] === '') {
    start += 1
  }
  while (end >= start && lines[end] === '') {
    end -= 1
  }

  const result = []
  let previousWasBlank = false

  for (let i = start; i <= end; i += 1) {
    const line = lines[i]
    if (line === '') {
      if (!previousWasBlank) {
        result.push('')
        previousWasBlank = true
      }
    } else {
      result.push(line)
      previousWasBlank = false
    }
  }

  return result.join('\n')
}

function parseDescriptionText(text) {
  const normalizedText = text.replace(/\r\n?/g, '\n')
  const tags = Array.from(
    new Set(
      Array.from(normalizedText.matchAll(/(^|\s)#([\w-]+)/g), ([, , tag]) => tag.toLowerCase())
    )
  )

  const lines = normalizedText.split('\n')
  const preambleLines = []
  const sections = {
    summary: [],
    details: []
  }

  let currentSection = null
  let hasExplicitSections = false

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()

    if (/^summary:?$/i.test(trimmed)) {
      currentSection = 'summary'
      hasExplicitSections = true
      continue
    }

    if (/^details?:?$/i.test(trimmed)) {
      currentSection = 'details'
      hasExplicitSections = true
      continue
    }

    const hadContent = trimmed.length > 0
    const cleanedLine = rawLine
      .replace(/(^|\s)#[\w-]+/g, '$1')
      .replace(/[ \t]+/g, ' ')
      .trim()

    // Skip lines that only contained hashtags
    if (hadContent && cleanedLine === '') {
      continue
    }

    if (currentSection) {
      sections[currentSection].push(cleanedLine)
    } else {
      preambleLines.push(cleanedLine)
    }
  }

  let summary = ''
  let details = ''

  if (hasExplicitSections) {
    summary = joinCleanedLines(sections.summary)
    if (!summary) {
      summary = joinCleanedLines(preambleLines)
    }
    details = joinCleanedLines(sections.details)
  } else {
    summary = joinCleanedLines(preambleLines)
  }

  return {
    description: summary,
    summary,
    details,
    tags
  }
}

async function readDescription(galleryDir) {
  const descriptionPath = path.join(galleryDir, 'description.txt')
  if (!(await fileExists(descriptionPath))) {
    return {
      description: '',
      summary: '',
      details: '',
      tags: []
    }
  }

  const text = await fs.readFile(descriptionPath, 'utf8')
  return parseDescriptionText(text)
}

async function getGalleryPhotos(galleryDir) {
  const entries = await fs.readdir(galleryDir, { withFileTypes: true })

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
}

async function generateManifest() {
  // Photos live on R2 and are excluded from git, so public/photos
  // won't exist on CI/CD build servers. Skip gracefully.
  if (!(await fileExists(photosDir))) {
    console.log('No public/photos directory found — skipping manifest generation (photos are on R2)')
    return
  }

  const dirEntries = await fs.readdir(photosDir, { withFileTypes: true })

  const galleryDirs = dirEntries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith('.'))

  const galleries = []

  for (const id of galleryDirs) {
    const galleryDir = path.join(photosDir, id)
    const photos = await getGalleryPhotos(galleryDir)
    const metadata = await readDescription(galleryDir)

    galleries.push({
      id,
      description: metadata.description,
      summary: metadata.summary,
      details: metadata.details,
      tags: metadata.tags,
      photos
    })
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    galleries
  }

  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  console.log(`Generated ${path.relative(projectRoot, manifestPath)} with ${galleries.length} galleries`)
}

generateManifest().catch((error) => {
  console.error('Failed to generate gallery manifest:', error)
  process.exit(1)
})

