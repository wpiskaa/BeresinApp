const sections = [
  ['1. Identitas dan ruang lingkup', 'Beresin diselenggarakan oleh [nama badan/penyelenggara] dan beralamat di [domisili]. Ketentuan ini mengatur penggunaan platform, layanan, akun, dan transaksi antara Pengguna, termasuk Mahasiswa, Penyedia Jasa, dan pihak lain.'],
  ['2. Definisi', 'Platform adalah situs dan aplikasi Beresin. Pengguna adalah setiap orang yang mengakses Platform. Penyedia Jasa menawarkan layanan atau barang. Pesanan adalah permintaan yang disepakati melalui Platform.'],
  ['3. Kelayakan pengguna', 'Pengguna wajib cakap hukum, memberikan data benar, dan mematuhi peraturan yang berlaku. Pengguna di bawah umur hanya dapat menggunakan layanan dengan persetujuan wali jika diwajibkan hukum.'],
  ['4. Akun dan keamanan', 'Akun bersifat pribadi. Pengguna bertanggung jawab menjaga kata sandi, kode verifikasi, dan perangkatnya serta wajib segera melaporkan akses tidak sah.'],
  ['5. Peran Penyedia Jasa', 'Penyedia Jasa wajib menyampaikan informasi layanan secara akurat, memiliki kewenangan menyediakan layanan, dan memenuhi Pesanan sesuai kesepakatan.'],
  ['6. Pesanan dan kontrak', 'Pesanan menjadi mengikat ketika dikonfirmasi melalui Platform. Perubahan hanya berlaku jika tercatat dan disetujui para pihak.'],
  ['7. Harga dan biaya', 'Harga, biaya layanan, pajak, dan biaya pembayaran ditampilkan sebelum konfirmasi sepanjang tersedia. Kewajiban pajak masing-masing pihak menjadi tanggung jawab pihak tersebut.'],
  ['8. Pembayaran dan escrow', 'Pembayaran wajib menggunakan kanal resmi. Dana dapat ditahan sampai Pesanan selesai, masa keberatan berakhir, atau sengketa diputus. Penahanan dapat dilakukan untuk verifikasi, refund, chargeback, keamanan, atau hukum.'],
  ['9. Pembatalan dan pengembalian dana', 'Pembatalan diajukan melalui Platform. Besaran pengembalian dana mempertimbangkan waktu pembatalan, progres layanan, kebijakan listing, bukti, dan tabel berikut.'],
  ['10. Kewajiban Pengguna', 'Pengguna wajib memberi informasi benar, membayar tepat waktu, menghormati pihak lain, menjaga bukti, dan menggunakan Platform secara aman serta bertanggung jawab.'],
  ['11. Larangan', 'Dilarang melakukan penipuan, pemalsuan, manipulasi ulasan, pelanggaran hak kekayaan intelektual, penyalahgunaan data, pelecehan, diskriminasi, spam, scraping, malware, akses tanpa izin, transaksi ilegal, atau pengalihan transaksi untuk menghindari perlindungan Platform.'],
  ['12. Konten dan hak kekayaan intelektual', 'Pengguna mempertahankan hak atas kontennya dan memberikan lisensi terbatas kepada Beresin untuk menyimpan, menampilkan, dan memprosesnya guna menjalankan Platform. Pengguna menjamin konten tidak melanggar hak pihak lain.'],
  ['13. Data pribadi', 'Data diproses untuk akun, verifikasi, Pesanan, pembayaran, keamanan, dukungan, dan kewajiban hukum sesuai kebijakan privasi serta peraturan perlindungan data yang berlaku.'],
  ['14. Moderasi dan sanksi', 'Beresin dapat meminta bukti, menurunkan konten, membatasi fitur, menahan dana, membatalkan Pesanan, menangguhkan, atau menutup akun berdasarkan bukti, dampak, riwayat, keselamatan, dan kewajiban hukum.'],
  ['15. Laporan dan sengketa', 'Laporan disampaikan melalui [kontak resmi] dengan ID Pesanan, kronologi, dan bukti. Para pihak diupayakan menyelesaikan sengketa melalui musyawarah terlebih dahulu tanpa menghilangkan hak hukum masing-masing.'],
  ['16. Ketersediaan dan tanggung jawab', 'Platform dapat mengalami gangguan, pemeliharaan, keterlambatan pihak ketiga, atau kesalahan informasi. Beresin bukan pelaksana layanan dan tidak menjamin hasil Pesanan, sejauh diizinkan hukum.'],
  ['17. Perubahan dan penghentian', 'Beresin dapat mengubah Ketentuan dengan menampilkan versi dan tanggal berlaku. Pengguna dapat menutup akun setelah kewajiban selesai. Ketentuan yang telah timbul tetap berlaku.'],
  ['18. Hukum yang berlaku', 'Ketentuan ini tunduk pada hukum Republik Indonesia. Pemberitahuan dapat disampaikan melalui Platform atau [email kontak]. Domisili hukum para pihak berada di [kota], tanpa mengurangi kewenangan forum hukum lain yang ditentukan peraturan.'],
] as const

export function PublicTermsPage() {
  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 lg:px-8 print:bg-white print:px-0">
      <article className="mx-auto max-w-4xl rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="border-b border-line pb-6">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-brand">Beresin</p>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Syarat dan Ketentuan Penggunaan Beresin</h1>
          <p className="mt-3 text-sm text-ink-2">Versi 1.0 | Berlaku sejak: 17 Desember 2026</p>
        </header>
        <nav aria-label="Daftar isi" className="my-8 rounded-xl bg-brand-soft p-5 print:hidden">
          <h2 className="font-bold text-ink">Daftar isi</h2>
          <ol className="mt-3 grid gap-2 text-sm text-brand sm:grid-cols-2">
            {sections.map(([title]) => <li key={title}><a href={`#${title.split('.')[0]}`}>{title}</a></li>)}
            <li><a href="#lampiran-a">Lampiran A. Informasi penyelenggara</a></li>
          </ol>
        </nav>
        <div className="space-y-7 text-sm leading-7 text-ink-2">
          {sections.map(([title, body]) => <section key={title} id={title.split('.')[0]}><h2 className="mb-2 text-lg font-bold text-ink">{title}</h2><p>{body}</p>{title.startsWith('9.') && <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] border-collapse text-left text-xs"><thead><tr className="bg-canvas"><th className="border border-line p-2">Kondisi</th><th className="border border-line p-2">Pengembalian dana</th></tr></thead><tbody>{[['Sebelum pekerjaan dimulai','100%, dikurangi biaya yang tidak dapat dikembalikan'],['Pekerjaan telah dimulai','Penuh atau sebagian sesuai layanan yang belum diterima'],['Setelah selesai','Untuk cacat material, ketidaksesuaian, atau kegagalan yang terbukti']].map(([a,b]) => <tr key={a}><td className="border border-line p-2">{a}</td><td className="border border-line p-2">{b}</td></tr>)}</tbody></table></div>}</section>)}
          <section id="lampiran-a"><h2 className="mb-2 text-lg font-bold text-ink">Lampiran A. Informasi penyelenggara</h2><dl className="space-y-2"><div><dt className="font-semibold text-ink">Nama badan/penyelenggara</dt><dd>[nama badan/penyelenggara]</dd></div><div><dt className="font-semibold text-ink">Alamat/domisili</dt><dd>[domisili], [kota]</dd></div><div><dt className="font-semibold text-ink">Kontak</dt><dd>[email kontak] | [nomor kontak]</dd></div><div><dt className="font-semibold text-ink">Batas refund terjadwal</dt><dd>[x] jam sebelum jadwal, sesuai kebijakan Pesanan</dd></div></dl></section>
        </div>
      </article>
    </main>
  )
}
