export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "cara-memesan",
    question: "Bagaimana cara memesan menu di Bakso Kalijogo?",
    answer:
      "Buka halaman Menu, pilih hidangan yang ingin dipesan, atur jumlah atau tambahkan catatan pada tiap item, lalu buka Keranjang dan lanjutkan ke Checkout untuk mengirim pesanan.",
  },
  {
    id: "mode-qr-meja",
    question: "Bagaimana cara menggunakan Mode QR Meja saat makan di tempat?",
    answer:
      "Scan QR code yang tersedia di meja Anda menggunakan kamera ponsel. Anda akan diarahkan ke halaman menu khusus nomor meja tersebut sehingga pesanan langsung masuk ke dapur sesuai meja Anda.",
  },
  {
    id: "metode-pembayaran",
    question: "Metode pembayaran apa saja yang tersedia?",
    answer:
      "Kami mendukung pembayaran Tunai (Cash), QRIS, dan Transfer Bank sesuai metode yang sedang diaktifkan oleh toko pada halaman Checkout.",
  },
  {
    id: "delivery-ongkir",
    question: "Bagaimana ketentuan pesan antar (Delivery) dan ongkos kirimnya?",
    answer:
      "Saat memilih Delivery Outlet di halaman Checkout, pilih area pengiriman Anda untuk melihat tarif ongkos kirim dan estimasi waktu antar. Total akhir dihitung otomatis oleh sistem.",
  },
  {
    id: "lacak-pesanan",
    question: "Bagaimana cara melacak status pesanan saya?",
    answer:
      "Setelah checkout berhasil, Anda langsung diarahkan ke halaman pelacakan yang diperbarui otomatis setiap 5 detik. Pesanan juga tersimpan otomatis di halaman Riwayat pada perangkat Anda.",
  },
  {
    id: "batalkan-pesanan",
    question: "Apakah pesanan yang sudah dibuat bisa dibatalkan?",
    answer:
      "Pesanan hanya dapat dibatalkan sendiri selama statusnya masih Menunggu Konfirmasi (PENDING) dan belum dibayar melalui tombol Batalkan Pesanan di halaman detail atau riwayat.",
  },
  {
    id: "stok-habis",
    question: "Mengapa ada menu yang bertanda Habis atau hilang dari keranjang?",
    answer:
      "Stok menu diperbarui secara real-time mengikuti ketersediaan dapur. Jika stok habis saat Anda hendak checkout, sistem otomatis menyesuaikan agar pesanan tetap akurat.",
  },
  {
    id: "hubungi-toko",
    question: "Bagaimana cara menghubungi outlet jika butuh bantuan?",
    answer:
      "Anda dapat menghubungi kami langsung melalui tombol Chat WhatsApp di halaman Hubungi Kami, bagian bawah halaman Bantuan ini, atau dari halaman status pesanan Anda.",
  },
];
