import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function FinalCTA() {
  return (
    <section className="py-24 bg-slate-950">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="relative rounded-3xl border border-indigo-500/20 bg-gradient-to-b from-indigo-950/50 to-slate-950 px-8 py-16 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/5 via-transparent to-sky-600/5 pointer-events-none" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-16 bg-gradient-to-b from-indigo-500/40 to-transparent" />

          <div className="relative">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight mb-4">
              Siap Menjadikan Setiap Event Lebih Berkesan?
            </h2>
            <p className="text-lg text-slate-400 mb-10 max-w-xl mx-auto leading-relaxed">
              Kelola pengalaman photobooth Anda dalam satu platform yang powerful dan mudah digunakan.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-7 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-indigo-600/30 active:scale-[0.98] group"
              >
                Mulai Sekarang
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" strokeWidth={2.5} />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 px-7 py-4 border border-slate-700 hover:border-slate-600 text-slate-300 hover:text-white font-medium rounded-xl transition-all"
              >
                Lihat Harga
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
