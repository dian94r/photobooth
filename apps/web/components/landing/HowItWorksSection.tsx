import React from "react";

const STEPS = [
  {
    number: "01",
    title: "Setup",
    description:
      "Hubungkan perangkat photobooth dan daftarkan station ke platform.",
    color: "text-primary",
    line: "bg-primary/30",
  },
  {
    number: "02",
    title: "Kustomisasi",
    description:
      "Pilih template foto, tambahkan branding event, dan atur layout strip.",
    color: "text-primary",
    line: "bg-primary/30",
  },
  {
    number: "03",
    title: "Ambil Foto",
    description:
      "Customer masuk, sesi dimulai, countdown berjalan, foto diambil otomatis.",
    color: "text-violet-400",
    line: "bg-violet-500/30",
  },
  {
    number: "04",
    title: "Cetak",
    description:
      "Hasil foto dicetak otomatis ke printer. Customer mengambil print strip.",
    color: "text-success",
    line: "bg-success/30",
  },
  {
    number: "05",
    title: "Bagikan",
    description:
      "Customer scan QR Code di strip untuk membuka galeri digital foto mereka.",
    color: "text-amber-400",
    line: null,
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-24 bg-surface/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-4">
            Cara Kerja
          </h2>
          <p className="text-foreground-secondary text-lg leading-relaxed">
            Dari setup hingga foto siap dibagikan — prosesnya simpel dan
            terintegrasi.
          </p>
        </div>

        {/* Desktop: horizontal timeline */}
        <div className="hidden lg:flex items-start gap-0">
          {STEPS.map((step, idx) => (
            <div
              key={step.number}
              className="flex-1 flex flex-col items-center"
            >
              <div className="flex items-center w-full mb-8">
                <div
                  className={`flex-1 h-px ${idx > 0 ? STEPS[idx - 1].line : "bg-transparent"}`}
                />
                <div className="w-12 h-12 rounded-full border-2 border-border bg-surface flex items-center justify-center shrink-0">
                  <span className={`text-sm font-bold font-mono ${step.color}`}>
                    {step.number}
                  </span>
                </div>
                <div
                  className={`flex-1 h-px ${step.line ?? "bg-transparent"}`}
                />
              </div>
              <div className="w-full text-center px-4">
                <h3 className="text-base font-semibold text-foreground mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-foreground-secondary leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Mobile: vertical list */}
        <div className="lg:hidden space-y-0">
          {STEPS.map((step, idx) => (
            <div key={step.number} className="flex gap-5">
              <div className="flex flex-col items-center">
                <div
                  className={`w-10 h-10 rounded-full border-2 border-border bg-surface flex items-center justify-center shrink-0`}
                >
                  <span className={`text-xs font-bold font-mono ${step.color}`}>
                    {step.number}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className="w-px flex-1 bg-accent my-2" />
                )}
              </div>
              <div className={`pb-8 ${idx === STEPS.length - 1 ? "pb-0" : ""}`}>
                <h3 className="text-base font-semibold text-foreground mb-1 pt-2">
                  {step.title}
                </h3>
                <p className="text-sm text-foreground-secondary leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
