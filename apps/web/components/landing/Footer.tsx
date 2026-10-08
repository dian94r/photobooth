import React from 'react';
import Link from 'next/link';
import { Camera } from 'lucide-react';

const FOOTER_LINKS = [
  { label: 'Beranda', href: '/' },
  { label: 'Fitur', href: '#features' },
  { label: 'Harga', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Masuk', href: '/login' },
  { label: 'Daftar', href: '/register' },
];

export function Footer() {
  return (
    <footer className="bg-slate-950 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
          {/* Brand */}
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center">
                <Camera className="w-4 h-4 text-white" strokeWidth={2} />
              </div>
              <span className="font-bold text-white tracking-tight">PhotoBooth</span>
            </Link>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
              Platform manajemen photobooth all-in-one untuk bisnis dan event organizer.
            </p>
          </div>

          {/* Links */}
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-600">
            © 2026 PhotoBooth. All rights reserved.
          </p>
          <div className="flex gap-5">
            <Link href="/privacy" className="text-xs text-slate-600 hover:text-slate-400 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-xs text-slate-600 hover:text-slate-400 transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
