import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error handled by fallback recovery view
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-canvas px-4 py-12 text-ink">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-sm space-y-4">
            <h1 className="text-lg font-bold text-ink">Halaman perlu dimuat ulang</h1>
            <p className="text-sm text-ink-2 leading-relaxed">
              Terjadi pembaruan aplikasi atau gangguan sementara saat memuat tampilan. Muat ulang halaman untuk melanjutkan.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="beresin-glossy-btn inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold text-white"
              >
                Muat ulang halaman
              </button>
              <a
                href="/"
                className="inline-flex min-h-11 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
              >
                Ke Beranda
              </a>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
