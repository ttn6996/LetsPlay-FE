import { useEffect, useRef, useState } from 'react'
import { CloseOutlined, ShareAltOutlined } from '@ant-design/icons'
import { SakugaButton, type SakugaButtonElement } from './SakugaButton'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'letsplay.pwaDismissed'

function checkIsMobileWeb() {
  if (typeof window === 'undefined') return false
  const narrowViewport = window.matchMedia('(max-width: 767px)').matches
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  return narrowViewport || mobileUA
}

function checkIsStandalone() {
  if (typeof window === 'undefined') return false
  const displayStandalone = window.matchMedia('(display-mode: standalone)').matches
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return displayStandalone || iosStandalone
}

export function PwaInstallPrompt() {
  const [isMobileWeb, setIsMobileWeb] = useState(checkIsMobileWeb)
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone)
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISS_KEY) === '1')
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosHint, setShowIosHint] = useState(false)
  const installBtnRef = useRef<SakugaButtonElement>(null)

  useEffect(() => {
    const mqWidth = window.matchMedia('(max-width: 767px)')
    const mqStandalone = window.matchMedia('(display-mode: standalone)')

    const syncDeviceState = () => {
      setIsMobileWeb(checkIsMobileWeb())
      setIsStandalone(checkIsStandalone())
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsStandalone(true)
    }

    mqWidth.addEventListener('change', syncDeviceState)
    mqStandalone.addEventListener('change', syncDeviceState)
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      mqWidth.removeEventListener('change', syncDeviceState)
      mqStandalone.removeEventListener('change', syncDeviceState)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  if (!isMobileWeb || isStandalone || dismissed) {
    return null
  }

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice.outcome === 'accepted') {
        installBtnRef.current?.done()
        setDeferredPrompt(null)
        window.setTimeout(() => setIsStandalone(true), 700)
      }
      return
    }
    setShowIosHint((prev) => !prev)
  }

  function handleDismiss() {
    sessionStorage.setItem(DISMISS_KEY, '1')
    setDismissed(true)
  }

  return (
    <aside className="pwa-install-banner" aria-label="Cài đặt ứng dụng Kèo">
      <div className="pwa-install-main">
        <img
          src="/favicon.svg"
          alt="Logo Kèo"
          width={38}
          height={38}
          className="pwa-install-logo"
        />
        <div className="pwa-install-copy">
          <strong>Cài đặt Kèo</strong>
          <span>Mở nhanh như app, không tốn dung lượng</span>
        </div>
        <SakugaButton
          ref={installBtnRef}
          className="sakuga-mini-btn pwa-install-btn"
          onClick={() => void handleInstall()}
        >
          Cài đặt
        </SakugaButton>
        <button
          type="button"
          className="pwa-install-close"
          onClick={handleDismiss}
          aria-label="Đóng gợi ý cài đặt"
        >
          <CloseOutlined style={{ fontSize: 13 }} />
        </button>
      </div>

      {showIosHint && (
        <p className="pwa-ios-hint">
          Trên trình duyệt mobile, nhấn <ShareAltOutlined className="inline mx-0.5" />{' '}
          <b>Chia sẻ</b> rồi chọn <b>Thêm vào MH chính</b> để cài app.
        </p>
      )}
    </aside>
  )
}
