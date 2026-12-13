import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeftIcon, FileIcon, ShieldCheckIcon } from '../components/Icons'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah, getApiUrl } from '../lib/api'

interface PaymentMethod {
  kode?: string
  code?: string
  nama?: string
  name?: string
  deskripsi?: string
}

interface PaymentData {
  referensi_gateway?: string
  reference?: string
  metode?: string
  nominal?: number
  status?: string
  kedaluwarsa_pada?: string
  payment_url?: string
  instruksi?: string
}

export function PaymentPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [selectedMethod, setSelectedMethod] = useState('')
  const [payment, setPayment] = useState<PaymentData | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadPayment = useCallback(async () => {
    if (!orderId) return
    setLoading(true)
    setError(null)
    try {
      const [mRes, pRes] = await Promise.allSettled([
        apiRequest<PaymentMethod[]>('/payments/methods'),
        apiRequest<PaymentData>(`/orders/${orderId}/payment`),
      ])
      if (mRes.status === 'fulfilled' && Array.isArray(mRes.value.data)) {
        setMethods(mRes.value.data)
        const first = mRes.value.data[0]
        const firstCode = first?.kode || first?.code || ''
        if (firstCode) setSelectedMethod((prev) => prev || firstCode)
      }
      if (pRes.status === 'fulfilled' && pRes.value.data) {
        setPayment(pRes.value.data)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat status pembayaran.')
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => {
    void loadPayment()
  }, [loadPayment])

  async function createPayment(e: React.FormEvent) {
    e.preventDefault()
    if (!orderId || !selectedMethod) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await apiRequest<PaymentData>(`/orders/${orderId}/payment`, {
        method: 'POST',
        body: { metode: selectedMethod },
      })
      setPayment(res.data)
      setNotice('Transaksi payment gateway dibuat. Selesaikan pembayaran sebelum batas waktu 60 menit.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal membuat transaksi pembayaran.')
    } finally {
      setBusy(false)
    }
  }

  async function simulateSandboxPay() {
    const ref = payment?.referensi_gateway || payment?.reference
    if (!ref) return
    setBusy(true)
    setError(null)
    try {
      await apiRequest(`/sandbox/payments/${ref}/pay`, { method: 'POST' })
      setNotice('Pembayaran sandbox berhasil diproses. Memperbarui status escrow...')
      await loadPayment()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mensimulasikan pembayaran sandbox.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to={orderId ? `/pesanan/${orderId}` : '/pesanan'}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
        >
          <ChevronLeftIcon size={18} />
          Ke detail pesanan
        </Link>
        <span className="text-xs font-semibold text-ink-2">Langkah 4 dari 4</span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-ink">Pembayaran payment gateway</h1>

      {loading ? (
        <LoadingState label="Memeriksa status pembayaran dan metode aktif..." />
      ) : (
        <div className="space-y-6">
          {error && <ErrorState message={error} onRetry={() => void loadPayment()} />}
          {notice && (
            <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
              {notice}
            </div>
          )}

          {payment && (payment.referensi_gateway || payment.reference) ? (
            <section className="rounded-lg border border-line bg-surface p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-ink-2">Referensi transaksi gateway</p>
                  <p className="font-mono text-sm font-bold text-ink">
                    {payment.referensi_gateway || payment.reference}
                  </p>
                </div>
                <StatusTag label={payment.status || 'MENUNGGU'} tone={orderStatusTone(payment.status)} />
              </div>

              <div className="border-y border-line py-4 space-y-1">
                <p className="text-xs text-ink-2">Total yang dibayarkan ke escrow</p>
                <p className="text-2xl font-bold text-ink">{formatRupiah(payment.nominal)}</p>
                {payment.kedaluwarsa_pada && (
                  <p className="text-xs text-wait-text">
                    Batas waktu pembayaran: {formatDateWib(payment.kedaluwarsa_pada)}
                  </p>
                )}
              </div>

              {payment.instruksi && <p className="text-sm text-ink-2">{payment.instruksi}</p>}

              <div className="flex flex-wrap gap-3">
                {payment.payment_url && (
                  <a
                    href={payment.payment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    Buka halaman pembayaran gateway
                  </a>
                )}
                {payment.status !== 'BERHASIL' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void simulateSandboxPay()}
                    className="inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-2 disabled:opacity-50"
                  >
                    Bayar via Sandbox (uji)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadPayment()}
                  className="inline-flex min-h-11 items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
                >
                  Periksa status
                </button>
                {orderId && (
                  <a
                    href={getApiUrl(`/orders/${orderId}/receipt`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
                  >
                    <FileIcon size={16} />
                    Unduh kuitansi PDF
                  </a>
                )}
              </div>
            </section>
          ) : (
            <form onSubmit={createPayment} className="rounded-lg border border-line bg-surface p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-ink">Pilih metode pembayaran aktif</h2>
                <p className="text-xs text-ink-2">
                  Platform tidak menyimpan nomor kartu atau CVV. Pembayaran dialihkan melalui payment gateway.
                </p>
              </div>

              <div className="space-y-2.5">
                {(methods.length > 0
                  ? methods
                  : [
                      { kode: 'qris', nama: 'QRIS', deskripsi: 'Scan dari m-Banking atau e-wallet' },
                      { kode: 'va_bca', nama: 'Virtual Account Bank', deskripsi: 'Verifikasi otomatis melalui webhook' },
                      { kode: 'ewallet', nama: 'E-Wallet', deskripsi: 'Halaman pembayaran hosted vendor' },
                    ]
                ).map((m) => {
                  const code = m.kode || m.code || ''
                  const active = selectedMethod === code
                  return (
                    <label
                      key={code}
                      className={`flex min-h-14 items-center gap-3 rounded-lg border px-4 py-3 ${
                        active ? 'border-brand bg-brand-soft' : 'border-line bg-canvas'
                      }`}
                    >
                      <input
                        type="radio"
                        name="metode"
                        value={code}
                        checked={active}
                        onChange={() => setSelectedMethod(code)}
                        className="h-4 w-4 accent-brand"
                      />
                      <div>
                        <p className="text-sm font-semibold text-ink">{m.nama || m.name || code}</p>
                        {m.deskripsi && <p className="text-xs text-ink-2">{m.deskripsi}</p>}
                      </div>
                    </label>
                  )
                })}
              </div>

              <div className="flex items-start gap-2.5 rounded-lg bg-canvas p-3 text-xs text-ink-2">
                <ShieldCheckIcon size={16} className="mt-0.5 text-brand" />
                <span>Dana yang masuk akan ditahan pada escrow hingga pekerjaan dinyatakan selesai.</span>
              </div>

              <button
                type="submit"
                disabled={busy || !selectedMethod}
                className="min-h-12 w-full rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {busy ? 'Membuat transaksi...' : 'Buat transaksi pembayaran'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
