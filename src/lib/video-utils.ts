import type { CompressionQuality } from './compressor'

export type VideoMetadata = {
  duration: number // 秒
  width: number
  height: number
}

export const getVideoMetadata = (file: File): Promise<VideoMetadata> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'

    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src)
      resolve({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
      })
    }

    video.onerror = () => {
      URL.revokeObjectURL(video.src)
      reject(new Error('動画のメタデータ取得に失敗しました'))
    }

    video.src = URL.createObjectURL(file)
  })
}

// ビットレート品質から推定ビットレートを計算（bps）
const getEstimatedBitrate = (quality: CompressionQuality, width: number, height: number): number => {
  const pixels = width * height

  // 品質係数（ピクセルあたりのビット数/フレーム）
  // MediaBunnyの実測値に基づいて調整
  const qualityFactors = {
    'very-low': 0.005,
    'low': 0.007,
    'medium': 0.011,
    'high': 0.017,
    'very-high': 0.024,
  }

  const factor = qualityFactors[quality]
  const targetBitrate = pixels * factor * 30 // 30fps想定

  return targetBitrate
}

export const estimateCompressedSize = (
  metadata: VideoMetadata,
  quality: CompressionQuality,
  targetWidth?: number
): number => {
  // リサイズ後の解像度を計算
  let finalWidth = metadata.width
  let finalHeight = metadata.height

  if (targetWidth && targetWidth < metadata.width) {
    finalWidth = targetWidth
    finalHeight = Math.round((metadata.height * targetWidth) / metadata.width)
  }

  // ビデオビットレートを推定
  const videoBitrate = getEstimatedBitrate(quality, finalWidth, finalHeight)

  // オーディオビットレートを推定（128kbps固定）
  const audioBitrate = 128000

  // 合計ビットレート
  const totalBitrate = videoBitrate + audioBitrate

  // ファイルサイズ = (ビットレート × 時間) / 8
  const estimatedBytes = (totalBitrate * metadata.duration) / 8

  return estimatedBytes
}