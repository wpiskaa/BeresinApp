import { useCallback, useEffect, useMemo, useState } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib } from '../lib/api'

interface TermsVersion {
  nomor_versi?: string
  berlaku_dari?: string
  ringkasan_perubahan?: string
  isi_markdown?: string
}

interface TermsSection {
  id: string
  title: string
  content: string
}

interface TermsDocument {
  title: string
  intro: string
  sections: TermsSection[]
}

const DEFAULT_TITLE = 'Syarat dan Ketentuan Penggunaan Beresin'

function parseDocument(markdown: string): TermsDocument {
  const lines = markdown.split('\n')
  let title = DEFAULT_TITLE
  const introLines: string[] = []
  const sections: TermsSection[] = []
  let current: TermsSection | null = null

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)/)
    const h2 = line.match(/^##\s+(.+)/)
    if (h1) {
      title = h1[1].trim()
      continue
    }
    if (h2) {
      current = { id: `section-${sections.length}`, title: h2[1].trim(), content: '' }
      sections.push(current)
      continue
    }
    // Nomor versi ditampilkan di header, lewati baris bold versi di badan dokumen
    if (/^\*\*Versi\s+[^*]+\*\*$/i.test(line.trim())) continue
    if (current) current.content += `${line}\n`
    else introLines.push(line)
  }

  return { title, intro: introLines.join('\n').trim(), sections }
}

const remarkPlugins = [remarkGfm]

const markdownComponents: Components = {
  h3: ({ children }) => <h3 className="pt-2 text-base font-bold text-ink">{children}</h3>,
  p: ({ children }) => <p className="text-sm leading-7 text-ink-2">{children}</p>,
  ol: ({ children }) => <ol className="list-decimal space-y-2 pl-5 text-sm leading-7 text-ink-2">{children}</ol>,
  ul: ({ children }) => <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-ink-2">{children}</ul>,
  strong: ({ children }) => <strong className="font-bold text-ink">{children}</strong>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto pt-2">
      <table className="w-full min-w-[680px] border-collapse text-left text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-line bg-brand-soft p-2 font-bold text-ink">{children}</th>,
  td: ({ children }) => <td className="border border-line p-2 align-top text-ink-2">{children}</td>,
}

function Markdown({ content }: { content: string }) {
  return <ReactMarkdown remarkPlugins={remarkPlugins} components={markdownComponents}>{content}</ReactMarkdown>
}

export function PublicTermsPage() {
  const [terms, setTerms] = useState<TermsVersion | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // undefined = belum disentuh (default buka section pertama), null = semua tertutup
  const [openOverride, setOpenOverride] = useState<string | null | undefined>(undefined)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiRequest<TermsVersion>('/terms/current')
      setTerms(res.data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat syarat dan ketentuan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const doc = useMemo(() => (terms?.isi_markdown ? parseDocument(terms.isi_markdown) : null), [terms])
  const openId = openOverride === undefined ? (doc?.sections[0]?.id ?? null) : openOverride

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 text-ink sm:px-6 lg:px-8">
      <article className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
        <header className="border-b border-line bg-surface px-6 py-8 sm:px-10">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-brand">Beresin</p>
          {doc && (
            <>
              <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">{doc.title}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                {terms?.nomor_versi && (
                  <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
                    Versi {terms.nomor_versi}
                  </span>
                )}
                {terms?.berlaku_dari && <span>Berlaku sejak: {formatDateWib(terms.berlaku_dari)}</span>}
              </div>
              {terms?.ringkasan_perubahan && (
                <p className="mt-3 max-w-3xl text-sm leading-7 text-ink-2">
                  <strong className="font-bold text-ink">Ringkasan perubahan: </strong>
                  {terms.ringkasan_perubahan}
                </p>
              )}
            </>
          )}
          <a
            href="mailto:admin@beresinser.my.id"
            className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark"
          >
            Hubungi Admin
          </a>
        </header>

        <div className="border-b border-line bg-brand-soft px-6 py-4 text-sm text-ink-2 sm:px-10">
          Gunakan daftar bagian di bawah untuk membaca ketentuan yang relevan.
        </div>

        <div className="space-y-6 px-6 py-6 sm:px-10">
          {loading ? (
            <LoadingState label="Memuat syarat dan ketentuan..." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : !doc ? (
            <ErrorState
              title="Dokumen tidak tersedia"
              message="Isi syarat dan ketentuan belum tersedia di server. Silakan coba lagi atau hubungi Admin."
              onRetry={() => void load()}
            />
          ) : (
            <>
              {doc.intro && (
                <div className="space-y-3">
                  <Markdown content={doc.intro} />
                </div>
              )}
              {doc.sections.length > 0 && (
                <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                  {doc.sections.map((section) => {
                    const isOpen = openId === section.id
                    return (
                      <section key={section.id} id={section.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenOverride(isOpen ? null : section.id)}
                          className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left hover:bg-canvas sm:px-5"
                        >
                          <span className="text-base font-bold text-ink">{section.title}</span>
                          <span className="text-xl font-semibold text-brand" aria-hidden="true">
                            {isOpen ? '−' : '+'}
                          </span>
                        </button>
                        {isOpen && (
                          <div className="space-y-3 px-4 pb-5 sm:px-5">
                            <Markdown content={section.content} />
                          </div>
                        )}
                      </section>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <footer className="border-t border-line px-6 py-6 text-sm text-ink-2 sm:px-10">
          <p>Butuh bantuan terkait ketentuan atau transaksi?</p>
          <a href="mailto:admin@beresinser.my.id" className="mt-2 inline-block font-bold text-brand hover:underline">
            admin@beresinser.my.id
          </a>
        </footer>
      </article>
    </main>
  )
}
