import { useState, useEffect, useRef } from 'react'
import {
  Camera,
  ImagePlus,
  RotateCcw,
  Loader2,
  MessageCircle,
  AlertCircle,
  CheckCircle2,
  ScanLine,
  Leaf,
} from 'lucide-react'
import {
  buildWhatsAppUrl,
  buildScanMessage,
  getWhatsAppConfig,
} from './whatsappUtils'
import { getLocalDateString } from './useNotifications'
import { prepareImageDataUrl } from './imageUtils'
import { supabase } from './supabaseClient'
import { getEdgeFunctionError } from './edgeFunctionUtils'
import { buildTreatmentSummary } from './healthStatus'
import SaveScanToGarden from './SaveScanToGarden'

export default function PlantScan({
  user,
  gardenRefreshKey = 0,
  onGoToGarden,
  onScanComplete,
}) {
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const cameraInputRef = useRef(null)
  const galleryInputRef = useRef(null)

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please choose an image file (JPG, PNG, or WebP).')
      return
    }

    setImage(file)
    setPreview(URL.createObjectURL(file))
    setResult(null)
    setErrorMsg('')
  }

  const handleReset = () => {
    setImage(null)
    setPreview(null)
    setResult(null)
    setErrorMsg('')
    if (cameraInputRef.current) cameraInputRef.current.value = ''
    if (galleryInputRef.current) galleryInputRef.current.value = ''
  }

  const handleScan = async () => {
    if (!image) return

    setLoading(true)
    setErrorMsg('')
    setResult(null)

    try {
      const dataUrl = await prepareImageDataUrl(image)

      const { data, error } = await supabase.functions.invoke('plant-identify', {
        body: {
          image: dataUrl,
          mode: 'diagnose',
        },
      })

      if (error) {
        const msg = await getEdgeFunctionError(error, 'Scan failed. Please try again.')
        throw new Error(msg)
      }

      const scanResult = data?.result || null
      setResult(scanResult)

      const topPlant = scanResult?.classification?.suggestions?.[0]?.name || ''
      const topIssue = scanResult?.disease?.suggestions?.[0]?.name || ''
      if (topPlant || topIssue) {
        onScanComplete?.({ plantName: topPlant, issueName: topIssue })
      }
    } catch (err) {
      console.error(err)
      setErrorMsg(
        err?.message || 'Something went wrong. Please check your internet and try again.'
      )
    }

    setLoading(false)
  }

  const topSuggestion = result?.classification?.suggestions?.[0]
  const diseases = Array.isArray(result?.disease?.suggestions) ? result.disease.suggestions : []
  const notAPlant = result?.is_plant?.binary === false
  const waConfig = getWhatsAppConfig()
  const scanWaUrl = buildWhatsAppUrl(
    buildScanMessage({
      plantName: topSuggestion?.name || '',
      confidence:
        typeof topSuggestion?.probability === 'number'
          ? topSuggestion.probability * 100
          : undefined,
      issueName: diseases[0]?.name || '',
      scanDate: getLocalDateString(),
    })
  )

  return (
    <div className="garden-card rounded-[22px] p-5 sm:p-7 w-full">
      <div className="mb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-leaf mb-1">
          Plant Diagnostics
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-normal text-forest leading-tight">
          Scan Plant &amp; Diagnose
        </h2>
        <p className="text-sm text-moss mt-1">
          Capture a clear photo of a leaf to identify the plant and check for health issues.
        </p>
      </div>

      {/* Large Botanical Camera Scanning Area */}
      {preview ? (
        <div className="relative mb-5 rounded-[20px] overflow-hidden border border-border-soft bg-linen">
          <img
            src={preview}
            alt="Selected plant preview"
            className="w-full max-h-80 object-cover"
          />
          {loading && (
            <div className="absolute inset-0 bg-forest/55 backdrop-blur-[2px] flex flex-col items-center justify-center text-white gap-2.5">
              <Loader2 className="w-8 h-8 animate-spin text-gold" />
              <span className="text-sm font-medium">Analyzing leaf...</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleReset}
            aria-label="Clear selected photo"
            className="absolute top-3 right-3 min-h-[36px] flex items-center gap-1.5 bg-white/95 text-bark text-xs font-medium px-3.5 py-1.5 rounded-full shadow-sm hover:bg-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      ) : (
        <div className="relative mb-5 rounded-[20px] border-2 border-dashed border-sage-strong bg-linen/70 px-6 py-12 text-center">
          {/* Subtle Earth Gold viewfinder corners */}
          <span className="absolute top-4 left-4 w-5 h-5 border-t-2 border-l-2 border-gold rounded-tl-md" />
          <span className="absolute top-4 right-4 w-5 h-5 border-t-2 border-r-2 border-gold rounded-tr-md" />
          <span className="absolute bottom-4 left-4 w-5 h-5 border-b-2 border-l-2 border-gold rounded-bl-md" />
          <span className="absolute bottom-4 right-4 w-5 h-5 border-b-2 border-r-2 border-gold rounded-br-md" />

          <div className="w-16 h-16 rounded-[18px] bg-sage text-forest flex items-center justify-center mx-auto mb-3.5">
            <Leaf className="w-8 h-8" />
          </div>
          <p className="font-display text-lg font-normal text-forest">
            Frame a single leaf in daylight
          </p>
          <p className="text-xs text-moss mt-1 max-w-xs mx-auto leading-relaxed">
            Hold steady and focus closely on any spots, curling, or discolouration.
          </p>
        </div>
      )}

      {/* Controls */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="min-h-[48px] flex items-center justify-center gap-2 bg-forest text-white text-sm font-medium px-4 py-2.5 rounded-[16px] cursor-pointer hover:bg-forest-dark active:scale-[0.98] transition shadow-sm">
          <Camera className="w-4 h-4 shrink-0" />
          <span>Take Photo</span>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
        <label className="min-h-[48px] flex items-center justify-center gap-2 bg-sage text-forest border border-sage-strong text-sm font-medium px-4 py-2.5 rounded-[16px] cursor-pointer hover:bg-sage-strong/60 active:scale-[0.98] transition">
          <ImagePlus className="w-4 h-4 shrink-0" />
          <span>From Gallery</span>
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleScan}
        disabled={!image || loading}
        className="w-full min-h-[50px] flex items-center justify-center gap-2 bg-leaf text-white font-medium px-6 py-3 rounded-[16px] hover:bg-leaf-hover active:scale-[0.99] disabled:opacity-45 transition shadow-sm"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Scanning...
          </>
        ) : (
          <>
            <ScanLine className="w-4 h-4" />
            Scan Plant
          </>
        )}
      </button>

      {errorMsg && (
        <div className="mt-4 flex items-start gap-2.5 bg-terracotta-soft border border-terracotta/25 text-terracotta rounded-[16px] p-3.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="break-words">{errorMsg}</p>
        </div>
      )}

      {result && notAPlant && (
        <div className="mt-4 flex items-start gap-2.5 bg-gold-soft border border-gold/30 text-[#7d5526] rounded-[16px] p-3.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            This photo does not look like a plant. Please take a clear photo of a leaf in good light.
          </p>
        </div>
      )}

      {result && !notAPlant && (
        <div className="mt-6 pt-6 border-t border-border-soft space-y-4">
          {topSuggestion && (
            <div className="bg-sage/65 border border-sage-strong rounded-[18px] p-5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-[11px] font-medium text-leaf uppercase tracking-[0.12em]">
                  Identified Plant
                </p>
                <span className="text-xs font-medium text-forest bg-white border border-sage-strong px-2.5 py-0.5 rounded-full">
                  {(topSuggestion.probability * 100).toFixed(1)}% match
                </span>
              </div>
              <h3 className="font-display text-2xl font-normal text-forest break-words">
                {topSuggestion.name}
              </h3>
              {Array.isArray(topSuggestion.details?.common_names) &&
                topSuggestion.details.common_names.length > 0 && (
                  <p className="text-xs text-moss mt-1.5 break-words">
                    Also known as: {topSuggestion.details.common_names.slice(0, 4).join(', ')}
                  </p>
                )}
            </div>
          )}

          {diseases.length > 0 ? (
            <div>
              <h3 className="font-display text-lg font-normal text-terracotta mb-2.5">
                Possible Issues &amp; Treatments
              </h3>
              <div className="space-y-3">
                {diseases.map((d, i) => {
                  const pct = Math.min(100, Math.round(d.probability * 100))
                  return (
                    <div
                      key={i}
                      className="bg-terracotta-soft/55 border border-terracotta/20 rounded-[18px] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-bark break-words">{d.name}</p>
                        <span className="shrink-0 text-xs font-medium text-terracotta">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-white/85 rounded-full overflow-hidden mt-2 mb-3">
                        <div
                          className="h-full bg-terracotta rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {d.details?.treatment && (
                        <div className="space-y-2 text-sm text-bark/90">
                          {Array.isArray(d.details.treatment.biological) &&
                            d.details.treatment.biological.length > 0 && (
                              <div className="bg-white rounded-[12px] p-3 border border-border-soft">
                                <span className="text-[11px] font-medium text-leaf uppercase tracking-wider block mb-0.5">
                                  Biological
                                </span>
                                <p className="break-words text-xs sm:text-sm">
                                  {d.details.treatment.biological.join(', ')}
                                </p>
                              </div>
                            )}
                          {Array.isArray(d.details.treatment.chemical) &&
                            d.details.treatment.chemical.length > 0 && (
                              <div className="bg-white rounded-[12px] p-3 border border-border-soft">
                                <span className="text-[11px] font-medium text-terracotta uppercase tracking-wider block mb-0.5">
                                  Chemical
                                </span>
                                <p className="break-words text-xs sm:text-sm">
                                  {d.details.treatment.chemical.join(', ')}
                                </p>
                              </div>
                            )}
                          {Array.isArray(d.details.treatment.prevention) &&
                            d.details.treatment.prevention.length > 0 && (
                              <div className="bg-white rounded-[12px] p-3 border border-border-soft">
                                <span className="text-[11px] font-medium text-forest uppercase tracking-wider block mb-0.5">
                                  Prevention
                                </span>
                                <p className="break-words text-xs sm:text-sm">
                                  {d.details.treatment.prevention.join(', ')}
                                </p>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 bg-sage border border-sage-strong text-forest rounded-[16px] p-3.5 text-sm font-medium">
              <CheckCircle2 className="w-5 h-5 text-leaf shrink-0" />
              <span>No major health issues detected</span>
            </div>
          )}

          <SaveScanToGarden
            user={user}
            imageFile={image}
            plantLabel={topSuggestion?.name || ''}
            problemName={diseases[0]?.name || ''}
            treatmentSummary={buildTreatmentSummary(diseases[0])}
            gardenRefreshKey={gardenRefreshKey}
            onGoToGarden={onGoToGarden}
          />

          <div className="space-y-1.5">
            <a
              href={scanWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-[#16a34a] text-white text-sm font-medium py-3 px-4 rounded-[16px] hover:bg-[#15803d] active:scale-[0.99] transition shadow-sm"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              Send to Specialist on WhatsApp
            </a>
            {!waConfig.isValid && (
              <p className="text-[11px] text-[#7d5526] bg-gold-soft border border-gold/30 rounded-[12px] px-3 py-1.5 text-center">
                Note: Set a full 12-digit <code className="font-mono">VITE_WHATSAPP_NUMBER</code> (91 + 10 digits) in .env.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
