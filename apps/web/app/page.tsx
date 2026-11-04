import type { Metadata } from 'next';
import { getServerUser } from '@/lib/supabase/server-user';
import { Navbar } from '@/components/landing/Navbar';
import { HeroSection } from '@/components/landing/HeroSection';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { HowItWorksSection } from '@/components/landing/HowItWorksSection';
import { PricingSection } from '@/components/landing/PricingSection';
import { UseCasesSection } from '@/components/landing/UseCasesSection';
import { FAQSection } from '@/components/landing/FAQSection';
import { FinalCTA } from '@/components/landing/FinalCTA';
import { Footer } from '@/components/landing/Footer';

export const metadata: Metadata = {
  title: 'PhotoBooth — Platform Manajemen Photobooth All-in-One',
  description:
    'Kelola photobooth, kamera, printer, template, QR gallery, dan event dalam satu platform yang powerful.',
  openGraph: {
    title: 'PhotoBooth — Platform Manajemen Photobooth All-in-One',
    description:
      'Kelola photobooth, kamera, printer, template, QR gallery, dan event dalam satu platform yang powerful.',
    type: 'website',
    url: 'https://photobooth.id',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PhotoBooth — Platform Manajemen Photobooth All-in-One',
    description:
      'Kelola photobooth, kamera, printer, template, QR gallery, dan event dalam satu platform yang powerful.',
  },
};

export default async function LandingPage() {
  // Detect auth state server-side for auth-aware Navbar CTAs
  const user = await getServerUser();
  const isLoggedIn = !!user;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar isLoggedIn={isLoggedIn} />
      <main>
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
        <UseCasesSection />
        <PricingSection isLoggedIn={isLoggedIn} />
        <FAQSection />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
