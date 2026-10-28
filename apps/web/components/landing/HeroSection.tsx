import React from 'react';
import Link from 'next/link';
import { getButtonClasses } from '@/components/ui/button';
import { Camera, Zap, Shield, CheckCircle } from 'lucide-react';

export function HeroSection() {
  const stats = [
    { icon: Zap, label: 'Offline-first', desc: 'Tetap jalan tanpa internet' },
    { icon: Shield, label: 'Aman & Terpercaya', desc: 'Data tersimpan lokal & cloud' },
    { icon: CheckCircle, label: 'Siap Pakai', desc: 'Tidak perlu setup rumit' },
  ];

  return (
    <section className="relative min-h-[90dvh] flex items-center pt-16 bg-background overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-[300px] h-[300px] bg-secondary/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center py-16 lg:py-24">
          
          {/* Left: Copy (spans 5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            <div className="space-y-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                <Camera className="h-4 w-4" />
                PhotoBoothPro v2.0
              </span>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold text-foreground tracking-tight leading-[1.1]">
                Kelola Photobooth Anda di Satu Platform.
              </h1>
              <p className="text-xl text-foreground-secondary leading-relaxed max-w-xl">
                Kamera, template, printer, galeri digital, dan analitik — terintegrasi tanpa ribet. Dibangun untuk event offline yang andal.
              </p>
            </div>

            {/* Trust indicators */}
            <div className="flex flex-wrap gap-6 pt-2">
              {stats.map((stat, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface/80 border border-border">
                    <stat.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{stat.label}</p>
                    <p className="text-xs text-foreground-secondary">{stat.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link href="/register" className={getButtonClasses('primary', 'lg', 'w-full sm:w-auto')}>Mulai Gratis</Link>
              <Link href="/login" className={getButtonClasses('outline', 'lg', 'w-full sm:w-auto')}>Masuk</Link>
            </div>
          </div>

          {/* Right: Dashboard preview (spans 7 cols) */}
          <div className="min-w-0 lg:col-span-7 relative mt-8 lg:mt-0 lg:ml-12">
            <div className="bg-surface rounded-2xl overflow-hidden border border-border shadow-2xl">
              <div className="w-full bg-gradient-to-br from-primary/5 via-background to-secondary/5 relative">
                {/* Mock dashboard UI */}
                <div className="p-4 sm:p-6 lg:p-8">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2 text-xs text-foreground-secondary">
                      <span className="w-2 h-2 rounded-full bg-success" />
                      <span>Ilustrasi dashboard</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-error/50" />
                      <div className="w-3 h-3 rounded-full bg-warning/50" />
                      <div className="w-3 h-3 rounded-full bg-success/50" />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="bg-surface/80 backdrop-blur rounded-xl p-5 border border-border/50">
                      <p className="text-xs font-semibold text-foreground-secondary">Sesi aktif</p>
                      <p className="mt-2 text-4xl font-extrabold text-foreground">24</p>
                      <p className="text-xs text-success">+12% dari kemarin</p>
                    </div>
                    <div className="bg-surface/80 backdrop-blur rounded-xl p-5 border border-border/50">
                      <p className="text-xs font-semibold text-foreground-secondary">Foto hari ini</p>
                      <p className="mt-2 text-4xl font-extrabold text-foreground">1,234</p>
                      <p className="text-xs text-secondary">+8% dari kemarin</p>
                    </div>
                    <div className="bg-surface/80 backdrop-blur rounded-xl p-5 border border-border/50">
                      <p className="text-xs font-semibold text-foreground-secondary">Antrean cetak</p>
                      <p className="mt-2 text-4xl font-extrabold text-foreground">3</p>
                      <p className="text-xs text-warning">Menunggu printer</p>
                    </div>
                  </div>
                  <div className="mt-6 h-40 bg-surface/50 rounded-xl border border-border/50 flex items-center justify-center">
                    <p className="text-foreground-muted text-sm">Area grafik aktivitas harian</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </section>
  );
}
