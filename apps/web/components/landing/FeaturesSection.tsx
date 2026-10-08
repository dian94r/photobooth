import React from "react";
import { Camera, Layers, Printer, QrCode, Image, Clock } from "lucide-react";

const FEATURES = [
  {
    icon: Camera,
    title: "Integrasi Kamera",
    description:
      "Dukungan workflow kamera dari smartphone, external webcam, hingga DSLR via perangkat agent lokal.",
    color: "text-primary",
    bg: "bg-primary/10",
    border: "border-primary/20",
  },
  {
    icon: Layers,
    title: "Template Foto",
    description:
      "Buat dan kelola template foto dengan layout, branding, dan frame yang dapat dikustomisasi sesuai event.",
    color: "text-primary",
    bg: "bg-primary/10",
    border: "border-primary/20",
  },
  {
    icon: Printer,
    title: "Integrasi Printer",
    description:
      "Kelola antrian cetak foto langsung dari dashboard. Mendukung printer dye-sublimation seperti DNP dan Mitsubishi.",
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    border: "border-violet-500/20",
  },
  {
    icon: QrCode,
    title: "QR Code Gallery",
    description:
      "Setiap sesi foto menghasilkan QR Code unik. Customer scan untuk langsung melihat dan mengunduh hasil foto.",
    color: "text-success",
    bg: "bg-success/10",
    border: "border-success/20",
  },
  {
    icon: Image,
    title: "Galeri Online",
    description:
      "Foto tersimpan di cloud dan dapat diakses melalui galeri digital yang aman dan cepat kapan saja.",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
  },
  {
    icon: Clock,
    title: "Galeri Berexpiry",
    description:
      "Setiap galeri atau QR Code dapat dikonfigurasi masa aktifnya untuk mengontrol retensi foto customer.",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/20",
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-4">
            Semua yang Dibutuhkan untuk Menjalankan Photobooth
          </h2>
          <p className="text-foreground-secondary text-lg leading-relaxed">
            Dari kamera hingga pengiriman foto digital, semua workflow
            photobooth ada dalam satu platform terintegrasi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className={`group p-6 rounded-2xl border ${feat.border} bg-surface/50 hover:bg-surface transition-all duration-200`}
              >
                <div
                  className={`w-11 h-11 rounded-xl ${feat.bg} border ${feat.border} flex items-center justify-center mb-5`}
                >
                  <Icon
                    className={`w-5 h-5 ${feat.color}`}
                    strokeWidth={1.75}
                  />
                </div>
                <h3 className="text-base font-semibold text-foreground mb-2">
                  {feat.title}
                </h3>
                <p className="text-sm text-foreground-secondary leading-relaxed">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
