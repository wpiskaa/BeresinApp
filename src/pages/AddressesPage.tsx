import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddressFormModal } from '../components/AddressFormModal'
import { useFeedback } from '../components/FeedbackProvider'
import { ChevronLeftIcon, PinIcon } from '../components/Icons'
import { EmptyState } from '../components/UiStates'
import {
  deleteSavedAddress,
  formatRegionLine,
  loadSavedAddresses,
  setPrimaryAddress,
  subscribeSavedAddresses,
  upsertSavedAddress,
  type SavedAddress,
} from '../lib/addresses'
import { useAuth } from '../lib/auth-context'

export function AddressesPage() {
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()
  const [addresses, setAddresses] = useState<SavedAddress[]>(() => loadSavedAddresses(user?.id))
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SavedAddress | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    setAddresses(loadSavedAddresses(user?.id))
    return subscribeSavedAddresses(() => {
      setAddresses(loadSavedAddresses(user?.id))
    })
  }, [user?.id])

  function openCreate() {
    setEditing(null)
    setModalOpen(true)
  }

  function openEdit(item: SavedAddress) {
    setEditing(item)
    setModalOpen(true)
  }

  function handleSave(data: Omit<SavedAddress, 'id' | 'updated_at'> & { id?: string }) {
    const next = upsertSavedAddress(data, user?.id)
    setAddresses(next)
    setModalOpen(false)
    setEditing(null)
    const msg = data.id ? 'Alamat berhasil diperbarui.' : 'Alamat baru berhasil disimpan.'
    setNotice(msg)
    toast(msg, 'success')
  }

  async function handleDelete(id: string) {
    const target = addresses.find((a) => a.id === id)
    const ok = await confirm({
      title: 'Hapus alamat ini?',
      description: target
        ? `Alamat "${target.jalan}" (${target.nama_penerima}) akan dihapus dari daftar Alamat Saya.`
        : 'Alamat yang dipilih akan dihapus permanen dari daftar Alamat Saya.',
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      danger: true,
    })
    if (!ok) return
    const next = deleteSavedAddress(id, user?.id)
    setAddresses(next)
    setModalOpen(false)
    setEditing(null)
    setNotice('Alamat berhasil dihapus.')
    toast('Alamat berhasil dihapus.', 'info')
  }

  function handleSetPrimary(id: string) {
    const next = setPrimaryAddress(id, user?.id)
    setAddresses(next)
    setNotice('Alamat utama berhasil diperbarui.')
    toast('Alamat utama berhasil diperbarui.', 'success')
  }

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 py-6 sm:px-6 lg:px-8 sm:py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="space-y-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-2 hover:text-ink"
          >
            <ChevronLeftIcon size={15} />
            Kembali ke katalog
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Alamat Saya</h1>
          <p className="text-xs sm:text-sm text-ink-2">
            Simpan alamat kos, kampus, rumah, atau alamat teman agar pemesanan keahlian lebih cepat.
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={openCreate}
            className="beresin-glossy-btn inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold text-white"
          >
            <span>+ Tambah Alamat Baru</span>
          </button>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-brand/25 bg-brand-soft px-4 py-2.5 text-xs font-semibold text-brand"
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Tutup
          </button>
        </div>
      )}

      {!user ? (
        <EmptyState
          title="Masuk untuk mengelola Alamat Saya"
          description="Simpan alamat kos, kampus, atau rumah lengkap dengan titik peta setelah kamu masuk ke akun Beresin."
          action={
            <Link
              to="/auth"
              className="beresin-glossy-btn inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-bold text-white"
            >
              Masuk atau daftar akun
            </Link>
          }
        />
      ) : addresses.length === 0 ? (
        <EmptyState
          title="Belum ada alamat tersimpan"
          description="Tambahkan alamat kos, kampus, atau rumah lengkap dengan titik peta supaya tinggal klik saat mencari atau memesan keahlian."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="beresin-glossy-btn inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-bold text-white"
            >
              + Tambah Alamat Pertama
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-line">
          <div className="flex items-center justify-between bg-canvas/70 px-5 py-2.5 text-xs font-semibold text-ink-2">
            <span>Daftar Alamat</span>
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
              {addresses.length} tersimpan
            </span>
          </div>

          {addresses.map((addr) => (
            <article key={addr.id} className="p-4 sm:p-5 space-y-2.5 hover:bg-canvas/40 transition-colors">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-bold text-ink">{addr.nama_penerima}</span>
                    <span className="text-line-strong" aria-hidden="true">|</span>
                    <span className="text-xs font-medium text-ink-2">{addr.no_telepon}</span>
                  </div>

                  <p className="text-sm text-ink leading-relaxed">
                    {addr.jalan}
                    {addr.detail_lainnya ? ` · ${addr.detail_lainnya}` : ''}
                  </p>

                  <p className="text-xs font-medium tracking-wide text-ink-2">
                    {formatRegionLine(addr)}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {addr.is_utama && (
                      <span className="inline-flex items-center rounded-md border border-brand px-2 py-0.5 text-[11px] font-bold text-brand">
                        Utama
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-md border border-line-strong bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink-2">
                      {addr.label}
                    </span>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${addr.lat},${addr.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-brand hover:underline"
                    >
                      <PinIcon size={11} />
                      <span>Lihat di Peta</span>
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(addr)}
                    className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
                  >
                    Ubah
                  </button>
                  {!addr.is_utama && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(addr.id)}
                      className="min-h-9 rounded-lg border border-brand/30 bg-brand-soft/60 px-3 text-xs font-semibold text-brand hover:bg-brand hover:text-white transition-colors"
                    >
                      Jadikan Utama
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-err-text hover:bg-err-bg"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Bottom Shopee-style Full-Width "+ Tambah Alamat Baru" Button */}
      {addresses.length > 0 && (
        <button
          type="button"
          onClick={openCreate}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand/45 bg-surface text-sm font-bold text-brand hover:border-brand hover:bg-brand-soft/40 transition-colors"
        >
          <span>+ Tambah Alamat Baru</span>
        </button>
      )}

      <AddressFormModal
        open={modalOpen}
        initial={editing}
        defaultName={user?.nama || ''}
        defaultPhone={user?.no_whatsapp || ''}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  )
}
