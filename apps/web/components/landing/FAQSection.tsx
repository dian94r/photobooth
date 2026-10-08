'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Apakah membutuhkan perangkat khusus?',
    a: 'Aplikasi dirancang untuk mendukung workflow photobooth dengan berbagai perangkat. Untuk fungsi kamera dan printer, Anda membutuhkan perangkat dengan agen lokal yang berjalan. Untuk manajemen dan dashboard, cukup browser modern.',
  },
  {
    q: 'Apakah foto bisa langsung dicetak?',
    a: 'Ya, workflow aplikasi mendukung integrasi printer dye-sublimation (seperti DNP DS620 dan Mitsubishi) untuk pencetakan foto langsung setelah sesi selesai.',
  },
  {
    q: 'Bagaimana customer mendapatkan fotonya?',
    a: 'Setelah sesi selesai, QR Code unik dihasilkan per sesi. Customer dapat scan QR Code pada hasil cetak untuk membuka galeri digital dan mengunduh foto mereka.',
  },
  {
    q: 'Apakah QR Code memiliki masa berlaku?',
    a: 'Ya, setiap galeri/QR Code dapat dikonfigurasi masa aktifnya — misalnya 7 hari, 30 hari, atau custom sesuai kebutuhan event Anda.',
  },
  {
    q: 'Apakah bisa digunakan untuk beberapa event sekaligus?',
    a: 'Tergantung paket yang dipilih. Paket Starter memiliki batasan event. Paket Professional dan Business mendukung unlimited event.',
  },
  {
    q: 'Apakah bisa menggunakan smartphone sebagai kamera?',
    a: 'Ya, workflow mendukung kamera dari smartphone sebagai sumber gambar melalui integrasi agen lokal yang kompatibel dengan berbagai perangkat.',
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-800 last:border-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-start justify-between gap-4 py-5 text-left group"
      >
        <span className="text-sm font-semibold text-white group-hover:text-indigo-300 transition-colors">{q}</span>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 shrink-0 mt-0.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          strokeWidth={2}
        />
      </button>
      {open && (
        <p className="text-sm text-slate-400 leading-relaxed pb-5">{a}</p>
      )}
    </div>
  );
}

export function FAQSection() {
  return (
    <section id="faq" className="py-24 bg-slate-900/30">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4">
            Pertanyaan Umum
          </h2>
          <p className="text-slate-400 text-lg">
            Ada pertanyaan lain? Hubungi kami kapan saja.
          </p>
        </div>
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl px-6 divide-y-0">
          {FAQS.map((item) => (
            <FAQItem key={item.q} {...item} />
          ))}
        </div>
      </div>
    </section>
  );
}
