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
    <footer className="bg-background border-t border-border/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
          {/* Brand */}
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                <Camera className="w-4 h-4 text-foreground" strokeWidth={2} />
              </div>
              <span className="font-bold text-foreground tracking-tight">PhotoBooth</span>
            </Link>
            <p className="text-xs text-foreground-muted max-w-xs leading-relaxed">
              Platform manajemen photobooth all-in-one untuk bisnis dan event organizer.
            </p>
          </div>

          {/* Links */}
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-sm text-foreground-muted hover:text-foreground transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-10 pt-6 border-t border-border/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-foreground-muted">
            © 2026 PhotoBooth. All rights reserved.
          </p>
          <div className="flex gap-5">
            <Link href="/privacy" className="text-xs text-foreground-muted hover:text-foreground-secondary transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-xs text-foreground-muted hover:text-foreground-secondary transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
