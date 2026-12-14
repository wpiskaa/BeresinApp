import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeftIcon, RefreshIcon, ShieldCheckIcon } from '../components/Icons'
import { BookingStepper } from '../components/OrderStepper'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah } from '../lib/api'
import { useAuth } from '../lib/auth-context'

type PaymentMethodCode = 'va' | 'qris' | 'ewallet' | 'card'

interface MethodOption {
  kode: PaymentMethodCode
  nama: string
  keterangan?: string
}

interface PaymentDetail {
  id?: string
  referensi_gateway?: string
  vendor?: string
  metode?: string
  nominal?: number
  biaya_admin?: number
  status?: string
  kode_bayar?: string
  nomor_va?: string
  qr_url?: string
  checkout_url?: string
  kedaluwarsa_pada?: string
  dibayar_pada?: string
  instruksi?: string
}

interface OrderSummary {
  id: string
  nomor?: string
  status?: string
  total_bayar?: number
  jasa?: { judul?: string } | null
}

const DEFAULT_METHODS: MethodOption[] = [
  { kode: 'qris', nama: 'QRIS', keterangan: 'Scan dari aplikasi bank atau dompet digital' },
  { kode: 'va', nama: 'Virtual Account', keterangan: 'Transfer otomatis antar bank' },
  { kode: 'ewallet', nama: 'E-Wallet', keterangan: 'Pembayaran instan dompet digital' },
  { kode: 'card', nama: 'Kartu Debit / Kredit', keterangan: 'Verifikasi 3DS melalui payment gateway' },
]

const ALLOWED_METHODS: ReadonlySet<string> = new Set(['va', 'qris', 'ewallet', 'card'])

function normalizeMethodList(raw: unknown): MethodOption[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_METHODS
  const parsed: MethodOption[] = []
  for (const item of raw) {
    if (typeof item === 'string' && ALLOWED_METHODS.has(item)) {
      const def = DEFAULT_METHODS.find((d) => d.kode === item)
      if (def) parsed.push(def)
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>
      const code = String(obj.kode || obj.code || obj.metode || '').toLowerCase()
      if (ALLOWED_METHODS.has(code)) {
        parsed.push({
          kode: code as PaymentMethodCode,
          nama: String(obj.nama || obj.label || code.toUpperCase()),
          keterangan: typeof obj.keterangan === 'string' ? obj.keterangan : undefined,
        })
      }
    }
  }
  return parsed.length > 0 ? parsed : DEFAULT_METHODS
}

export function PaymentPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const { user } = useAuth()

  const [order, setOrder] = useState<OrderSummary | null>(null)
  const [methods, setMethods] = useState<MethodOption[]>(DEFAULT_METHODS)
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodCode>('qris')
  const [payment, setPayment] = useState<PaymentDetail | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const loadPaymentData = useCallback(
    async (silent = false) => {
      if (!orderId || !user) {
        setLoading(false)
        return
      }
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const [ordRes, mRes, payRes] = await Promise.allSettled([
          apiRequest<OrderSummary>(`/orders/${orderId}`),
          apiRequest<{ methods?: unknown[] }>('/payments/methods'),
          apiRequest<PaymentDetail>(`/orders/${orderId}/payment`),
        ])

        if (ordRes.status === 'fulfilled' && ordRes.value.data) {
          setOrder(ordRes.value.data)
        } else if (ordRes.status === 'rejected' && !silent) {
          const err = ordRes.reason
          setError(err instanceof ApiError ? err.message : 'Gagal memuat detail pesanan.')
        }

        if (mRes.status === 'fulfilled') {
          const normalized = normalizeMethodList(mRes.value.data?.methods ?? mRes.value.data)
          setMethods(normalized)
        }

        if (payRes.status === 'fulfilled' && payRes.value.data && typeof payRes.value.data === 'object') {
          setPayment(payRes.value.data)
        }
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [orderId, user],
  )

  useEffect(() => {
    void loadPaymentData(false)
  }, [loadPaymentData])

  // Automatic 5-second polling while payment status is MENUNGGU
  const paymentStatus = (payment?.status || '').toUpperCase()
  const isWaitingPayment = payment !== null && (paymentStatus === 'MENUNGGU' || paymentStatus === '')

  useEffect(() => {
    if (!orderId || !user || !isWaitingPayment) return
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const res = await apiRequest<PaymentDetail>(`/orders/${orderId}/payment`)
          if (res.data && typeof res.data === 'object') {
            setPayment(res.data)
            const nextStatus = (res.data.status || '').toUpperCase()
            if (nextStatus === 'BERHASIL') {
              setNotice('Pembayaran terkonfirmasi oleh payment gateway. Dana masuk escrow.')
              void loadPaymentData(true)
            }
          }
        } catch {
          // Keep current state on transient poll failure
        }
      })()
    }, 5000)

    return () => window.clearInterval(timer)
  }, [orderId, user, isWaitingPayment, loadPaymentData])

  async function handleCreatePayment(e: React.FormEvent) {
    e.preventDefault()
    if (!orderId) return
    setBusy(true)
    setNotice(null)
    setError(null)
    try {
      const res = await apiRequest<PaymentDetail>(`/orders/${orderId}/payment`, {
        method: 'POST',
        body: { metode: selectedMethod },
      })
      if (res.data && typeof res.data === 'object') {
        setPayment(res.data)
      }
      setNotice(res.message || 'Tagihan pembayaran dibuat. Selesaikan sebelum batas waktu.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal membuat transaksi pembayaran.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSimulateSandboxPay() {
    if (!payment?.referensi_gateway) return
    setBusy(true)
    setNotice(null)
    try {
      const res = await apiRequest(`/sandbox/payments/${encodeURIComponent(payment.referensi_gateway)}/pay`, {
        method: 'POST',
      })
      setNotice(res.message || 'Simulasi pembayaran sandbox berhasil dikirim.')
      await loadPaymentData(true)
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Simulasi sandbox gagal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to={orderId ? `/pesanan/${orderId}` : '/pesanan'}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
        >
          <ChevronLeftIcon size={18} />
          Lihat detail pesanan
        </Link>
        <span className="text-xs font-semibold text-ink-2">Langkah 4 dari 4</span>
      </div>

      <BookingStepper currentStep={paymentStatus === 'BERHASIL' ? 4 : 3} />

      <div className="border-b border-line pb-5 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Pembayaran escrow payment gateway</h1>
        <p className="text-sm text-ink-2">
          Semua pembayaran diproses melalui payment gateway resmi. Dana ditahan di escrow hingga pekerjaan selesai dan kamu konfirmasi.
        </p>
      </div>

      {!user ? (
        <EmptyState
          title="Masuk untuk melanjutkan pembayaran"
          description="Sesi akun dibutuhkan untuk membuat dan memantau transaksi pembayaran pesananmu."
          action={
            <Link
              to="https://login.beresinser.my.id"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk ke akun
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat status pesanan dan metode pembayaran..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadPaymentData(false)} />
      ) : (
        <div className="space-y-6">
          {order && (
            <section className="rounded-lg border border-line bg-surface p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-ink-2">Pesanan #{order.nomor || order.id}</p>
                <p className="text-base font-bold text-ink">{order.jasa?.judul || 'Layanan Kampus'}</p>
              </div>
              <div className="text-right space-y-1">
                <StatusTag label={order.status || 'MENUNGGU_BAYAR'} tone={orderStatusTone(order.status)} />
                {typeof order.total_bayar === 'number' && (
                  <p className="text-lg font-bold text-brand">{formatRupiah(order.total_bayar)}</p>
                )}
              </div>
            </section>
          )}

          {notice && (
            <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
              {notice}
            </div>
          )}

          {payment ? (
            <section className="rounded-lg border border-line bg-surface p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div className="space-y-0.5">
                  <h2 className="text-base font-bold text-ink">Instruksi pembayaran</h2>
                  <p className="text-xs text-ink-2">
                    Status diperbarui otomatis setiap 5 detik selama menunggu pembayaran.
                  </p>
                </div>
                <StatusTag
                  label={payment.status || 'MENUNGGU'}
                  tone={orderStatusTone(payment.status)}
                  showLiveDot={isWaitingPayment || paymentStatus === 'BERHASIL'}
                />
              </div>

              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-canvas p-3.5 border border-line">
                  <dt className="text-xs text-ink-2">Referensi gateway</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-ink">
                    {payment.referensi_gateway || payment.id || '-'}
                  </dd>
                </div>
                <div className="rounded-lg bg-canvas p-3.5 border border-line">
                  <dt className="text-xs text-ink-2">Metode & vendor</dt>
                  <dd className="mt-1 font-semibold text-ink uppercase">
                    {payment.metode || selectedMethod} {payment.vendor ? `(${payment.vendor})` : ''}
                  </dd>
                </div>
                <div className="rounded-lg bg-canvas p-3.5 border border-line">
                  <dt className="text-xs text-ink-2">Total yang harus dibayar</dt>
                  <dd className="mt-1 text-base font-bold text-brand">
                    {formatRupiah(payment.nominal ?? order?.total_bayar)}
                  </dd>
                </div>
                <div className="rounded-lg bg-canvas p-3.5 border border-line">
                  <dt className="text-xs text-ink-2">
                    {paymentStatus === 'BERHASIL' ? 'Waktu pembayaran' : 'Batas waktu pembayaran'}
                  </dt>
                  <dd className="mt-1 font-semibold text-ink">
                    {formatDateWib(
                      paymentStatus === 'BERHASIL' ? payment.dibayar_pada : payment.kedaluwarsa_pada,
                    )}
                  </dd>
                </div>
              </dl>

              {(payment.nomor_va || payment.kode_bayar) && (
                <div className="rounded-lg border border-line-strong bg-subtle p-4 space-y-1">
                  <p className="text-xs font-semibold text-ink-2">Kode pembayaran / Nomor Virtual Account</p>
                  <p className="font-mono text-xl font-bold tracking-wider text-ink select-all">
                    {payment.nomor_va || payment.kode_bayar}
                  </p>
                </div>
              )}

              {payment.qr_url && (
                <div className="rounded-lg border border-line bg-canvas p-4 flex flex-col items-start gap-2">
                  <p className="text-xs font-semibold text-ink-2">Kode QRIS</p>
                  <img
                    src={payment.qr_url}
                    alt="Kode QRIS pembayaran pesanan"
                    width={220}
                    height={220}
                    className="rounded-lg border border-line bg-white p-2"
                  />
                </div>
              )}

              {payment.instruksi && (
                <p className="whitespace-pre-line text-sm text-ink-2">{payment.instruksi}</p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {payment.checkout_url && paymentStatus === 'MENUNGGU' && (
                  <a
                    href={payment.checkout_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    Buka halaman pembayaran gateway
                  </a>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void loadPaymentData(false)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                >
                  <RefreshIcon size={16} />
                  Periksa status sekarang
                </button>

                {paymentStatus === 'MENUNGGU' &&
                  payment.referensi_gateway &&
                  (payment.vendor === 'sandbox' || payment.vendor === 'mock' || !payment.vendor) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSimulateSandboxPay()}
                      className="inline-flex min-h-11 items-center rounded-lg border border-brand bg-brand-soft px-4 text-sm font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50"
                    >
                      {busy ? 'Memproses...' : 'Simulasikan bayar (Sandbox)'}
                    </button>
                  )}

                {paymentStatus === 'BERHASIL' && orderId && (
                  <Link
                    to={`/pesanan/${orderId}`}
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    Buka ruang pesanan & chat
                  </Link>
                )}
              </div>
            </section>
          ) : (
            <form onSubmit={handleCreatePayment} className="rounded-lg border border-line bg-surface p-6 space-y-5">
              <fieldset className="space-y-3">
                <legend className="text-base font-bold text-ink">Pilih metode pembayaran</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {methods.map((m) => (
                    <label
                      key={m.kode}
                      htmlFor={`pay-method-${m.kode}`}
                      className={`flex min-h-16 items-start gap-3 rounded-lg border p-4 transition-colors ${
                        selectedMethod === m.kode
                          ? 'border-brand bg-brand-soft'
                          : 'border-line bg-canvas hover:bg-subtle'
                      }`}
                    >
                      <input
                        id={`pay-method-${m.kode}`}
                        type="radio"
                        name="payment_method"
                        value={m.kode}
                        checked={selectedMethod === m.kode}
                        onChange={() => setSelectedMethod(m.kode)}
                        className="mt-1 h-4 w-4 accent-brand"
                      />
                      <span className="space-y-0.5">
                        <span className="block text-sm font-bold text-ink">{m.nama}</span>
                        {m.keterangan && <span className="block text-xs text-ink-2">{m.keterangan}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex items-start gap-2.5 rounded-lg bg-brand-soft p-3.5 text-xs text-brand">
                <ShieldCheckIcon size={16} className="mt-0.5" />
                <span>
                  Beresin tidak menyimpan data kartu maupun kode keamanan pembayaran. Seluruh transaksi diteruskan langsung ke payment gateway dan dilindungi escrow.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="min-h-12 w-full rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {busy ? 'Membuat tagihan pembayaran...' : 'Buat tagihan pembayaran'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
