import React from 'react';

const USE_CASES = [
  { label: 'Wedding', icon: '💒' },
  { label: 'Birthday Party', icon: '🎂' },
  { label: 'Corporate Event', icon: '🏢' },
  { label: 'Exhibition', icon: '🖼️' },
  { label: 'Graduation', icon: '🎓' },
  { label: 'Pesta & Gala', icon: '🥂' },
  { label: 'Event Organizer', icon: '📋' },
  { label: 'Photobooth Business', icon: '📸' },
];

export function UseCasesSection() {
  return (
    <section className="py-24 bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4">
            Cocok untuk Berbagai Event
          </h2>
          <p className="text-slate-400 text-lg">
            Dari pernikahan hingga pameran korporat — PhotoBooth siap untuk semua jenis acara.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {USE_CASES.map((uc) => (
            <div
              key={uc.label}
              className="group p-5 rounded-2xl border border-slate-800 bg-slate-900/40 hover:bg-slate-900 hover:border-slate-700 transition-all text-center"
            >
              <div className="text-3xl mb-3">{uc.icon}</div>
              <div className="text-sm font-semibold text-slate-300 group-hover:text-white transition-colors">{uc.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
