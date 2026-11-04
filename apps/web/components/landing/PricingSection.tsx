'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { PRICING_PLANS, COMPARISON_ROWS, formatPrice, type BillingPeriod } from '@/lib/pricing';

export function PricingSection({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
  const [billing, setBilling] = useState<BillingPeriod>('monthly');

  return (
    <section id="pricing" className="py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="max-w-2xl mx-auto text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-4">
            Harga Transparan untuk Setiap Bisnis
          </h2>
          <p className="text-foreground-secondary text-lg leading-relaxed">
            Pilih paket yang sesuai kebutuhan. Upgrade atau downgrade kapan saja.
          </p>

          {/* Billing toggle */}
          <div className="mt-8 inline-flex items-center bg-surface border border-border rounded-xl p-1 gap-1">
            <button
              onClick={() => setBilling('monthly')}
              aria-pressed={billing === 'monthly'}
              className={`px-3 sm:px-4 py-2 text-sm font-medium rounded-lg transition-colors ${ billing === 'monthly' ? 'bg-primary/10 text-primary shadow-sm' : 'text-foreground-secondary hover:text-primary' }`}
            >
              Bulanan
            </button>
            <button
              onClick={() => setBilling('yearly')}
              aria-pressed={billing === 'yearly'}
              className={`px-3 sm:px-4 py-2 text-sm font-medium rounded-lg transition-colors flex flex-wrap justify-center items-center gap-2 ${ billing === 'yearly' ? 'bg-primary/10 text-primary shadow-sm' : 'text-foreground-secondary hover:text-primary' }`}
            >
              Tahunan
              <span className="text-xs font-semibold px-1.5 py-0.5 bg-success/20 text-success rounded-md">
                Hemat 20%
              </span>
            </button>
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
          {PRICING_PLANS.map((plan) => {
            const price = plan.price[billing];
            const target = `/dashboard/subscription?plan=${encodeURIComponent(plan.id)}&billing=${billing}`;
            const href = plan.id === 'business' ? plan.cta.href : isLoggedIn ? target : `/login?next=${encodeURIComponent(target)}`;
            return (
              <div
                key={plan.id}
                className={`relative min-w-0 flex flex-col rounded-2xl border p-5 lg:p-7 transition-colors ${ plan.highlighted ? 'bg-primary/5 border-primary/50 shadow-xl shadow-primary/10 ring-1 ring-primary/30' : 'bg-surface/60 border-border hover:border-primary/30' }`}
              >
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="px-3 py-1 text-xs font-bold bg-primary text-white rounded-full shadow-md shadow-primary/30 whitespace-nowrap">
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div className="mb-6 md:min-h-24">
                  <h3 className="text-lg font-bold text-foreground mb-1">{plan.name}</h3>
                  <p className="text-sm text-foreground-secondary">{plan.description}</p>
                </div>

                <div className="mb-7 md:min-h-24">
                  {price !== null ? (
                    <div className="flex flex-wrap items-baseline gap-1">
                      <span className="text-3xl lg:text-4xl tabular-nums font-extrabold text-foreground tracking-tight">
                        {formatPrice(price, billing)}
                      </span>
                      <span className="text-foreground-secondary text-sm mb-1.5">/ bulan</span>
                    </div>
                  ) : (
                    <div className="text-3xl font-extrabold text-foreground">Custom</div>
                  )}
                  {billing === 'yearly' && price !== null && (
                    <p className="text-xs text-success mt-1">
                      Ditagih tahunan — hemat {formatPrice((plan.price.monthly! - price) * 12, billing)}/tahun
                    </p>
                  )}
                </div>

                <Link
                  href={href}
                   className={`w-full py-3 text-sm font-semibold text-center rounded-xl transition-colors mb-7 ${ plan.cta.variant === 'primary' ? 'bg-primary hover:bg-primary-hover text-white shadow-md shadow-primary/25' : 'border border-border hover:bg-primary/5 hover:border-primary/40 text-foreground hover:text-primary' }`}
                >
                  {plan.id === 'business' ? plan.cta.label : 'Review paket'}
                </Link>

                <ul className="space-y-3 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat.label} className="flex items-start gap-3">
                      {feat.included ? (
                        <Check className="w-4 h-4 text-success shrink-0 mt-0.5" strokeWidth={2.5} />
                      ) : (
                        <X className="w-4 h-4 text-foreground-muted shrink-0 mt-0.5" strokeWidth={2} />
                      )}
                      <span className={`text-sm leading-snug ${feat.included ? 'text-foreground' : 'text-foreground-muted'}`}>
                        {feat.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Comparison table */}
        <div className="rounded-2xl border border-border overflow-hidden">
          <div className="bg-surface/60 px-6 py-5 border-b border-border">
            <h3 id="pricing-comparison-title" className="text-lg font-bold text-foreground">Perbandingan Paket</h3>
            <p id="pricing-comparison-hint" className="mt-1 text-xs text-foreground-secondary sm:hidden">Geser tabel ke samping untuk melihat semua paket.</p>
          </div>
          <div role="region" aria-labelledby="pricing-comparison-title" aria-describedby="pricing-comparison-hint" tabIndex={0} className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[540px]">
              <caption className="sr-only">Perbandingan fitur paket Starter, Professional, dan Business</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="text-left px-6 py-4 text-sm font-medium text-foreground-secondary w-1/3">Fitur</th>
                  <th scope="col" className="text-center px-4 py-4 text-sm font-semibold text-foreground">Starter</th>
                  <th scope="col" className="text-center px-4 py-4 text-sm font-semibold text-primary bg-primary/5">Professional</th>
                  <th scope="col" className="text-center px-4 py-4 text-sm font-semibold text-foreground">Business</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider/60">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-surface/30 transition-colors">
                    <th scope="row" className="px-6 py-3.5 text-left text-sm font-normal text-foreground">{row.feature}</th>
                    <td className="text-center px-4 py-3.5 text-sm text-foreground-secondary">{row.starter}</td>
                    <td className="text-center px-4 py-3.5 text-sm text-foreground bg-primary/5">{row.professional}</td>
                    <td className="text-center px-4 py-3.5 text-sm text-foreground-secondary">{row.business}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
