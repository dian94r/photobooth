import React from 'react';
import Image from 'next/image';
import Link from 'next/link';

export function HeroSection() {
  return (
    <section className="relative min-h-[90dvh] flex items-center pt-16 bg-background">
      <div className="relative max-w-7xl mx-auto px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center py-16 lg:py-24">
          
          {/* Left: Copy (spans 5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            <div className="space-y-6">
              <h1 className="text-5xl lg:text-6xl font-semibold text-foreground tracking-tight leading-[1.1]">
                Pusat Kendali Bisnis Photobooth Anda.
              </h1>
              <p className="text-xl text-foreground-secondary leading-relaxed">
                Pantau kamera, atur template cetak, dan kelola galeri digital dari satu dashboard. Dibangun untuk stabilitas event offline.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center justify-center px-8 py-4 bg-primary text-white font-medium rounded-lg transition-colors hover:bg-primary-hover active:scale-[0.98]"
              >
                Buat Akun
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center px-8 py-4 border border-border text-foreground font-medium rounded-lg transition-colors hover:bg-accent active:scale-[0.98]"
              >
                Masuk
              </Link>
            </div>
          </div>

          {/* Right: Dashboard mockup (spans 7 cols, slightly offset) */}
          <div className="lg:col-span-7 relative mt-8 lg:mt-0 lg:ml-12">
            <div className="bg-surface rounded-xl overflow-hidden border border-border shadow-sm">
              <Image
                src="/dashboard-mockup.jpg"
                alt="Tampilan dashboard manajemen PhotoboothPro"
                width={900}
                height={560}
                className="w-full h-auto object-cover"
                priority
              />
            </div>
          </div>
          
        </div>
      </div>
    </section>
  );
}
