export type BillingPeriod = 'monthly' | 'yearly';

export interface PricingFeature {
  label: string;
  included: boolean;
  note?: string;
}

export interface PricingPlan {
  id: string;
  name: string;
  badge?: string;
  description: string;
  price: {
    monthly: number | null; // null = custom/contact
    yearly: number | null;
  };
  cta: {
    label: string;
    href: string;
    variant: 'primary' | 'outline' | 'ghost';
  };
  features: PricingFeature[];
  highlighted: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'Untuk bisnis photobooth yang baru memulai.',
    price: {
      monthly: 99000,
      yearly: 79000,
    },
    cta: {
      label: 'Mulai Gratis',
      href: '/register',
      variant: 'outline',
    },
    highlighted: false,
    features: [
      { label: '1 Photobooth station', included: true },
      { label: 'Basic photo template', included: true },
      { label: 'Digital gallery per session', included: true },
      { label: 'QR Code per session', included: true },
      { label: 'Dashboard dasar', included: true },
      { label: 'Email support', included: true },
      { label: 'Multiple station', included: false },
      { label: 'Custom branding', included: false },
      { label: 'Printer integration', included: false },
      { label: 'Analytics', included: false },
      { label: 'Team management', included: false },
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    badge: 'Paling Populer',
    description: 'Untuk bisnis photobooth yang sudah berjalan dan ingin scale.',
    price: {
      monthly: 299000,
      yearly: 239000,
    },
    cta: {
      label: 'Pilih Professional',
      href: '/register?plan=professional',
      variant: 'primary',
    },
    highlighted: true,
    features: [
      { label: 'Hingga 5 photobooth station', included: true },
      { label: 'Unlimited events', included: true },
      { label: 'Custom template & branding', included: true },
      { label: 'QR Code gallery per session', included: true },
      { label: 'Gallery expiration configurable', included: true },
      { label: 'Printer integration (DNP/Mitsubishi)', included: true },
      { label: 'Advanced dashboard & analytics', included: true },
      { label: 'Priority support', included: true },
      { label: 'Team management', included: false },
      { label: 'Custom domain gallery', included: false },
    ],
  },
  {
    id: 'business',
    name: 'Business',
    description: 'Untuk event organizer dan bisnis dengan kebutuhan skala besar.',
    price: {
      monthly: null,
      yearly: null,
    },
    cta: {
      label: 'Hubungi Kami',
      href: 'mailto:sales@photobooth.id',
      variant: 'outline',
    },
    highlighted: false,
    features: [
      { label: 'Unlimited photobooth station', included: true },
      { label: 'Unlimited events', included: true },
      { label: 'Custom template & branding', included: true },
      { label: 'QR Code & custom gallery domain', included: true },
      { label: 'Advanced analytics & reporting', included: true },
      { label: 'Printer integration', included: true },
      { label: 'Team management & multi-operator', included: true },
      { label: 'Dedicated account manager', included: true },
      { label: 'SLA & priority onboarding', included: true },
      { label: 'Custom integration & API', included: true },
    ],
  },
];

export const COMPARISON_ROWS = [
  {
    feature: 'Photobooth station',
    starter: '1',
    professional: 'Hingga 5',
    business: 'Unlimited',
  },
  {
    feature: 'Events',
    starter: 'Terbatas',
    professional: 'Unlimited',
    business: 'Unlimited',
  },
  {
    feature: 'QR Gallery',
    starter: '✓',
    professional: '✓',
    business: '✓',
  },
  {
    feature: 'Custom Template',
    starter: 'Basic',
    professional: '✓',
    business: '✓',
  },
  {
    feature: 'Printer Integration',
    starter: '—',
    professional: '✓',
    business: '✓',
  },
  {
    feature: 'Analytics',
    starter: '—',
    professional: '✓',
    business: '✓',
  },
  {
    feature: 'Custom Branding',
    starter: '—',
    professional: '✓',
    business: '✓',
  },
  {
    feature: 'Team Management',
    starter: '—',
    professional: '—',
    business: '✓',
  },
  {
    feature: 'Dedicated Support',
    starter: 'Email',
    professional: 'Priority',
    business: 'Account Manager',
  },
];

export function formatPrice(amount: number | null, period: BillingPeriod): string {
  if (amount === null) return 'Custom';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
