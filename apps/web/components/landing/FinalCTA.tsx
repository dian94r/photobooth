import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function FinalCTA() {
  return (
    <section className="py-24 bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="relative rounded-3xl border border-primary/20 bg-gradient-to-b from-background/50 to-background px-8 py-16 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 pointer-events-none" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-16 bg-gradient-to-b from-primary/40 to-transparent" />

          <div className="relative">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground tracking-tight mb-4">
              Siap Menjadikan Setiap Event Lebih Berkesan?
            </h2>
            <p className="text-lg text-foreground-secondary mb-10 max-w-xl mx-auto leading-relaxed">
              Kelola pengalaman photobooth Anda dalam satu platform yang
              powerful dan mudah digunakan.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-7 py-4 bg-primary hover:bg-primary text-white font-semibold rounded-xl transition-all shadow-lg shadow-primary/30 active:scale-[0.98] group"
              >
                Mulai Sekarang
                <ArrowRight
                  className="w-4 h-4 group-hover:translate-x-0.5 transition-transform"
                  strokeWidth={2.5}
                />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 px-7 py-4 border border-border hover:border-border text-foreground hover:text-primary font-medium rounded-xl transition-all"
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
