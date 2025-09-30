import {
  Input,
  Output,
  Conversion,
  ALL_FORMATS,
  BlobSource,
  Mp4OutputFormat,
  BufferTarget,
  QUALITY_VERY_LOW,
  QUALITY_LOW,
  QUALITY_MEDIUM,
  QUALITY_HIGH,
  QUALITY_VERY_HIGH,
  type VideoCodec,
} from 'mediabunny'

export type CompressionQuality = 'very-low' | 'low' | 'medium' | 'high' | 'very-high'
export type OutputCodec = 'avc' | 'hevc' | 'vp9' | 'av1'
export type FitMode = 'contain' | 'cover' | 'fill'

export type CompressionOptions = {
  quality: CompressionQuality
  codec?: OutputCodec
  maxWidth?: number
  fit?: FitMode
}

export type ProgressCallback = (progress: number) => void

const qualityMap = {
  'very-low': QUALITY_VERY_LOW,
  'low': QUALITY_LOW,
  'medium': QUALITY_MEDIUM,
  'high': QUALITY_HIGH,
  'very-high': QUALITY_VERY_HIGH,
} as const

export const compressVideo = async (
  file: File,
  options: CompressionOptions,
  onProgress?: ProgressCallback
): Promise<Blob> => {
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  })

  const output = new Output({
    format: new Mp4OutputFormat(),
    target: new BufferTarget(),
  })

  const videoOptions: {
    bitrate: number | typeof QUALITY_VERY_LOW | typeof QUALITY_LOW | typeof QUALITY_MEDIUM | typeof QUALITY_HIGH | typeof QUALITY_VERY_HIGH
    codec?: VideoCodec
    width?: number
    fit?: 'contain' | 'cover' | 'fill'
  } = {
    bitrate: qualityMap[options.quality],
  }

  if (options.codec) {
    videoOptions.codec = options.codec
  }

  if (options.maxWidth) {
    videoOptions.width = options.maxWidth
    videoOptions.fit = options.fit || 'contain'
  }

  const conversion = await Conversion.init({
    input,
    output,
    video: videoOptions,
    audio: {
      bitrate: qualityMap[options.quality],
    },
  })

  if (onProgress) {
    conversion.onProgress = onProgress
  }

  await conversion.execute()

  return new Blob([output.target.buffer!], { type: 'video/mp4' })
}

export const getSupportedCodecs = async (): Promise<OutputCodec[]> => {
  const codecs: OutputCodec[] = ['avc', 'hevc', 'vp9', 'av1']
  const supported: OutputCodec[] = []

  for (const codec of codecs) {
    const canEncode = await VideoEncoder.isConfigSupported({
      codec: codec === 'avc' ? 'avc1.42E01E' : codec === 'hevc' ? 'hvc1.1.6.L93.B0' : codec === 'vp9' ? 'vp09.00.10.08' : 'av01.0.04M.08',
      width: 640,
      height: 480,
    })

    if (canEncode.supported) {
      supported.push(codec)
    }
  }

  return supported
}