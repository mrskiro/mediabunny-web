import { useState, useCallback, useMemo, useEffect, type ChangeEvent, type DragEvent } from 'react'
import { compressVideo, type CompressionQuality, type OutputCodec, type FitMode } from './lib/compressor'
import { getVideoMetadata, estimateCompressedSize, type VideoMetadata } from './lib/video-utils'

export const App = () => {
  const [file, setFile] = useState<File | null>(null)
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null)
  const [quality, setQuality] = useState<CompressionQuality>('medium')
  const [codec, setCodec] = useState<OutputCodec>('avc')
  const [maxWidth, setMaxWidth] = useState<number>(1920)
  const [fit, setFit] = useState<FitMode>('contain')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [progress, setProgress] = useState<number>(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // 推定ファイルサイズを計算
  const estimatedSize = useMemo(() => {
    if (!metadata) return null
    return estimateCompressedSize(metadata, quality, maxWidth)
  }, [metadata, quality, maxWidth])

  // クリーンアップ: コンポーネントアンマウント時にBlobURLを解放
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile && selectedFile.type.startsWith('video/')) {
      setFile(selectedFile)
      setOutputBlob(null)

      // メタデータを取得
      try {
        const videoMetadata = await getVideoMetadata(selectedFile)
        setMetadata(videoMetadata)
      } catch (error) {
        console.error('メタデータ取得エラー:', error)
        setMetadata(null)
      }
    }
  }

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)

    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && droppedFile.type.startsWith('video/')) {
      setFile(droppedFile)
      setOutputBlob(null)

      // メタデータを取得
      try {
        const videoMetadata = await getVideoMetadata(droppedFile)
        setMetadata(videoMetadata)
      } catch (error) {
        console.error('メタデータ取得エラー:', error)
        setMetadata(null)
      }
    }
  }, [])

  const handleCompress = async () => {
    if (!file) return

    setIsProcessing(true)
    setProgress(0)
    setOutputBlob(null)

    // 既存のプレビューURLをクリーンアップ
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }

    try {
      const blob = await compressVideo(
        file,
        { quality, codec, maxWidth, fit },
        setProgress
      )
      setOutputBlob(blob)

      // プレビュー用のBlobURLを作成
      const url = URL.createObjectURL(blob)
      setPreviewUrl(url)
    } catch (error) {
      console.error('圧縮エラー:', error)
      alert('動画の圧縮に失敗しました')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownload = () => {
    if (!outputBlob) return

    const url = URL.createObjectURL(outputBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `compressed_${file?.name || 'video'}.mp4`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-slate-800 rounded-2xl shadow-2xl p-8">
        <h1 className="text-4xl font-bold text-white mb-2 text-center">MOV Compressor</h1>
        <p className="text-slate-400 text-center mb-8">MediaBunnyで動画を圧縮</p>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-8 mb-6 transition-colors ${
            isDragging
              ? 'border-blue-400 bg-blue-900/20'
              : 'border-slate-600 bg-slate-700/50'
          }`}
        >
          <input
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="hidden"
            id="file-input"
            disabled={isProcessing}
          />
          <label
            htmlFor="file-input"
            className="flex flex-col items-center cursor-pointer"
          >
            <svg
              className="w-12 h-12 text-slate-400 mb-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
            <span className="text-slate-300 text-base">
              {file ? file.name : 'クリックまたはドロップで動画を選択'}
            </span>
            {file && (
              <span className="text-slate-500 text-sm mt-2">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </span>
            )}
          </label>
        </div>

        {file && (
          <div className="grid gap-5 mb-6">
            {/* 動画の横幅 */}
            <div className="grid gap-2">
              <label className="text-slate-300 text-sm font-medium">
                動画の横幅（最大）: {maxWidth}px
              </label>
              <p className="text-slate-500 text-xs -mt-1">動画の幅がこの値より大きい場合、縮小されます</p>
              <input
                type="range"
                min="480"
                max="3840"
                step="160"
                value={maxWidth}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                disabled={isProcessing}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-500">
                <span>480p</span>
                <span>720p</span>
                <span>1080p (推奨)</span>
                <span>4K</span>
              </div>
            </div>

            {/* リサイズ方式 */}
            <div className="grid gap-2">
              <label className="text-slate-300 text-sm font-medium">リサイズ方式</label>
              <p className="text-slate-500 text-xs -mt-1">動画の縦横比をどのように扱うか</p>
              <div className="grid gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="fit"
                    value="contain"
                    checked={fit === 'contain'}
                    onChange={(e) => setFit(e.target.value as FitMode)}
                    disabled={isProcessing}
                    className="text-blue-500"
                  />
                  <span className="text-slate-300 text-sm">縦横比を維持（推奨）</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="fit"
                    value="cover"
                    checked={fit === 'cover'}
                    onChange={(e) => setFit(e.target.value as FitMode)}
                    disabled={isProcessing}
                    className="text-blue-500"
                  />
                  <span className="text-slate-300 text-sm">はみ出し部分をカット</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="fit"
                    value="fill"
                    checked={fit === 'fill'}
                    onChange={(e) => setFit(e.target.value as FitMode)}
                    disabled={isProcessing}
                    className="text-blue-500"
                  />
                  <span className="text-slate-300 text-sm">画面全体に引き伸ばす</span>
                </label>
              </div>
            </div>

            {/* ビットレート品質 */}
            <div className="grid gap-2">
              <label className="text-slate-300 text-sm font-medium">ビットレート品質</label>
              <p className="text-slate-500 text-xs -mt-1">品質が高いほどファイルサイズが大きくなります</p>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as CompressionQuality)}
                disabled={isProcessing}
                className="bg-slate-700 text-white rounded-lg px-4 py-2 border border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="very-low">最低画質（ファイル最小）</option>
                <option value="low">低画質（ファイル小）</option>
                <option value="medium">標準（推奨）</option>
                <option value="high">高画質（ファイル大）</option>
                <option value="very-high">最高画質（ファイル最大）</option>
              </select>

              {/* 推定サイズ表示 */}
              {estimatedSize && (
                <div className="mt-2 p-3 bg-blue-900/20 border border-blue-700 rounded-lg">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-blue-400">推定サイズ:</span>
                    <span className="text-blue-300 font-mono font-semibold">
                      ~{(estimatedSize / 1024 / 1024).toFixed(1)} MB
                    </span>
                  </div>
                  <p className="text-blue-400/70 text-xs mt-1">
                    ※実際のサイズは動画の内容により変動します
                  </p>
                </div>
              )}
            </div>

            {/* 詳細設定（折りたたみ） */}
            <div className="border-t border-slate-700 pt-4">
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-2 text-slate-400 hover:text-slate-300 text-sm transition-colors"
              >
                <svg
                  className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-90' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                詳細設定
              </button>

              {showAdvanced && (
                <div className="grid gap-2 mt-4">
                  <label className="text-slate-300 text-sm font-medium">コーデック</label>
                  <p className="text-slate-500 text-xs -mt-1">ほとんどの場合、H.264で問題ありません</p>
                  <select
                    value={codec}
                    onChange={(e) => setCodec(e.target.value as OutputCodec)}
                    disabled={isProcessing}
                    className="bg-slate-700 text-white rounded-lg px-4 py-2 border border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="avc">H.264 (AVC) - 推奨</option>
                    <option value="hevc">H.265 (HEVC)</option>
                    <option value="vp9">VP9</option>
                    <option value="av1">AV1</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {isProcessing && (
          <div className="mb-6">
            <div className="flex justify-between text-sm text-slate-300 mb-2">
              <span>処理中...</span>
              <span>{Math.round(progress * 100)}%</span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={handleCompress}
            disabled={!file || isProcessing}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-colors"
          >
            {isProcessing ? '処理中...' : '圧縮開始'}
          </button>

          <button
            onClick={handleDownload}
            disabled={!outputBlob}
            className="bg-green-600 hover:bg-green-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-colors"
          >
            ダウンロード
          </button>
        </div>

        {outputBlob && file && (
          <div className="mt-6 p-5 bg-green-900/20 border border-green-700 rounded-lg">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🎉</span>
              <span className="text-green-400 font-semibold">圧縮完了！</span>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-300">元のサイズ:</span>
                <span className="text-slate-300 font-mono">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-green-400">圧縮後:</span>
                <span className="text-green-400 font-mono font-semibold">{(outputBlob.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
              <div className="mt-2 pt-2 border-t border-green-800">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-300">削減率:</span>
                  <span className="text-green-400 font-semibold">
                    {Math.round((1 - outputBlob.size / file.size) * 100)}% 削減
                  </span>
                </div>
                <div className="mt-2 bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-green-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.round((1 - outputBlob.size / file.size) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 圧縮後の動画プレビュー */}
            {previewUrl && (
              <div className="mt-4 pt-4 border-t border-green-800">
                <label className="text-slate-300 text-sm font-medium mb-2 block">プレビュー</label>
                <video
                  src={previewUrl}
                  controls
                  className="w-full rounded-lg bg-black"
                  style={{ maxHeight: '400px' }}
                >
                  お使いのブラウザは動画再生に対応していません。
                </video>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}