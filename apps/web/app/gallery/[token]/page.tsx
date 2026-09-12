'use client';

import React, { useEffect, useState } from 'react';

interface GalleryData {
  session_code: string;
  customer_name?: string;
  event_name: string;
  expires_at: string;
  photos: { id: string; url: string; slot_index: number }[];
  isExpired: boolean;
}

export default function GalleryPage({ params }: { params: { token: string } }) {
  const [data, setData] = useState<GalleryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Validate token against mock/api
    setTimeout(() => {
      const isDemoExpired = params.token === 'expired-demo-token';
      const expiresDate = new Date();
      expiresDate.setDate(expiresDate.getDate() + 7);

      setData({
        session_code: 'GLA-8842',
        customer_name: 'Jordan & Maya Taylor',
        event_name: 'Tech Innovation Gala 2026',
        expires_at: expiresDate.toISOString(),
        photos: [
          { id: '1', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800', slot_index: 0 },
          { id: '2', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800', slot_index: 1 },
          { id: '3', url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800', slot_index: 2 }
        ],
        isExpired: isDemoExpired
      });
      setLoading(false);
    }, 500);
  }, [params.token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="animate-pulse flex flex-col items-center gap-2">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <span>Verifying secure gallery token...</span>
        </div>
      </div>
    );
  }

  if (!data || data.isExpired) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6 bg-slate-900/60 p-8 rounded-3xl border border-rose-500/20 shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Gallery Access Expired</h1>
            <p className="text-slate-400 text-sm mt-2">
              Per retention policy, access to this digital gallery has ended or the token has been revoked.
            </p>
          </div>
          <div className="p-3 bg-slate-800/50 rounded-xl text-xs text-slate-500 font-mono">
            Token: {params.token}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-12 space-y-10">
      {/* Header */}
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-8">
        <div>
          <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-semibold rounded-full">
            {data.event_name}
          </span>
          <h1 className="text-3xl font-extrabold text-white mt-2">Your Digital Photobooth Gallery</h1>
          <p className="text-slate-400 text-sm mt-1">Session {data.session_code} &bull; {data.customer_name}</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-400">Available Until:</div>
          <div className="text-sm font-semibold text-amber-400">{new Date(data.expires_at).toLocaleDateString()}</div>
        </div>
      </div>

      {/* Photos Grid */}
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        {data.photos.map((photo, i) => (
          <div key={photo.id} className="group relative bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
            <img src={photo.url} alt={`Photo ${i + 1}`} className="w-full h-80 object-cover group-hover:scale-105 transition duration-300" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition p-4 flex items-end justify-between">
              <span className="text-xs font-semibold text-white">Shot #{i + 1}</span>
              <a
                href={photo.url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 bg-white text-slate-900 text-xs font-bold rounded-lg shadow hover:bg-slate-200 transition"
              >
                Download
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Strip Composite Download Banner */}
      <div className="max-w-4xl mx-auto p-8 bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-slate-900 border border-indigo-500/30 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
        <div>
          <h2 className="text-xl font-bold text-white">Download High-Res 4x6 Strip</h2>
          <p className="text-slate-400 text-sm mt-1">Ready for printing or high-quality social sharing (300 DPI composite).</p>
        </div>
        <button
          onClick={() => alert('Downloading 4x6 final strip JPEG...')}
          className="px-6 py-3.5 bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 rounded-xl font-bold text-white shadow-lg shadow-indigo-500/25 transition"
        >
          Download Strip (JPEG)
        </button>
      </div>
    </div>
  );
}
