'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Camera, Menu, X } from 'lucide-react';
import { getButtonClasses } from '@/components/ui/button';

const NAV_LINKS = [
  { label: 'Fitur', href: '#features' },
  { label: 'Cara Kerja', href: '#how-it-works' },
  { label: 'Harga', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

interface NavbarProps {
  isLoggedIn?: boolean;
}

export function Navbar({ isLoggedIn }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${ scrolled ? 'bg-background/95 backdrop-blur-md border-b border-border/80 shadow-lg shadow-black/20' : 'bg-transparent' }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-md shadow-primary/30">
            <Camera className="w-4 h-4 text-foreground" strokeWidth={2} />
          </div>
          <span className="font-bold text-foreground tracking-tight text-lg">PhotoBooth</span>
        </Link>

        {/* Desktop nav */}
        <ul className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="px-3 py-2 text-sm font-medium text-foreground-secondary hover:text-primary transition-colors rounded-lg hover:bg-surface/5"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        {/* Desktop CTAs */}
        <div className="hidden lg:flex items-center gap-3">
          {isLoggedIn ? (
            <Link href="/dashboard" className={getButtonClasses('primary', 'sm')}>Dashboard</Link>
          ) : (
            <>
              <Link href="/login" className={getButtonClasses('ghost', 'sm')}>Masuk</Link>
              <Link href="/register" className={getButtonClasses('primary', 'sm')}>Mulai Gratis</Link>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          className="lg:hidden p-2 rounded-lg text-foreground-secondary hover:text-primary hover:bg-surface/5 transition-colors"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </nav>

      {/* Mobile menu */}
      {mobileOpen && (
        <div id="landing-mobile-menu" className="lg:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto bg-background/95 backdrop-blur-md border-t border-border/80 px-4 pb-6 pt-2">
          <ul className="space-y-1 mb-4">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 text-sm font-medium text-foreground hover:text-primary hover:bg-surface/5 rounded-lg transition-colors"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 pt-3 border-t border-border">
            {isLoggedIn ? (
              <Link href="/dashboard" onClick={() => setMobileOpen(false)} className={getButtonClasses('primary', 'default', 'w-full')}>Dashboard</Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)} className={getButtonClasses('outline', 'default', 'w-full')}>Masuk</Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className={getButtonClasses('primary', 'default', 'w-full')}>Mulai Gratis</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
