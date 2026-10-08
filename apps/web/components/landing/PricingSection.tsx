'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { PRICING_PLANS, COMPARISON_ROWS, formatPrice, type BillingPeriod } from '@/lib/pricing';

export function PricingSection() {
  const [billing, setBilling] = useState<BillingPeriod>('monthly');

  return (
    <section id="pricing" className="py-24 bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="max-w-2xl mx-auto text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4">
            Harga Transparan untuk Setiap Bisnis
          </h2>
          <p className="text-slate-400 text-lg leading-relaxed">
            Pilih paket yang sesuai kebutuhan. Upgrade atau downgrade kapan saja.
          </p>

          {/* Billing toggle */}
          <div className="mt-8 inline-flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
            <button
              onClick={() => setBilling('monthly')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                billing === 'monthly'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Bulanan
            </button>
            <button
              onClick={() => setBilling('yearly')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all flex items-center gap-2 ${
                billing === 'yearly'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Tahunan
              <span className="text-xs font-semibold px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-md">
                Hemat 20%
              </span>
            </button>
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
          {PRICING_PLANS.map((plan) => {
            const price = plan.price[billing];
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-2xl border p-7 transition-all ${
                  plan.highlighted
                    ? 'bg-indigo-950/60 border-indigo-500/50 shadow-xl shadow-indigo-900/20 ring-1 ring-indigo-500/30'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="px-3 py-1 text-xs font-bold bg-indigo-600 text-white rounded-full shadow-md shadow-indigo-600/30 whitespace-nowrap">
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className="text-lg font-bold text-white mb-1">{plan.name}</h3>
                  <p className="text-sm text-slate-400">{plan.description}</p>
                </div>

                <div className="mb-7">
                  {price !== null ? (
                    <div className="flex items-end gap-1">
                      <span className="text-4xl font-extrabold text-white tracking-tight">
                        {formatPrice(price, billing)}
                      </span>
                      <span className="text-slate-400 text-sm mb-1.5">/ bulan</span>
                    </div>
                  ) : (
                    <div className="text-3xl font-extrabold text-white">Custom</div>
                  )}
                  {billing === 'yearly' && price !== null && (
                    <p className="text-xs text-emerald-400 mt-1">
                      Ditagih tahunan — hemat {formatPrice((plan.price.monthly! - price) * 12, billing)}/tahun
                    </p>
                  )}
                </div>

                <Link
                  href={plan.cta.href}
                  className={`w-full py-3 text-sm font-semibold text-center rounded-xl transition-all mb-7 ${
                    plan.cta.variant === 'primary'
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/25'
                      : 'border border-slate-700 hover:border-slate-600 text-slate-300 hover:text-white'
                  }`}
                >
                  {plan.cta.label}
                </Link>

                <ul className="space-y-3 flex-1">
                  {plan.features.map((feat) => (
                    <li key={feat.label} className="flex items-start gap-3">
                      {feat.included ? (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" strokeWidth={2.5} />
                      ) : (
                        <X className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" strokeWidth={2} />
                      )}
                      <span className={`text-sm leading-snug ${feat.included ? 'text-slate-300' : 'text-slate-600'}`}>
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
        <div className="rounded-2xl border border-slate-800 overflow-hidden">
          <div className="bg-slate-900/60 px-6 py-5 border-b border-slate-800">
            <h3 className="text-lg font-bold text-white">Perbandingan Paket</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px]">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-left px-6 py-4 text-sm font-medium text-slate-400 w-1/3">Fitur</th>
                  <th className="text-center px-4 py-4 text-sm font-semibold text-white">Starter</th>
                  <th className="text-center px-4 py-4 text-sm font-semibold text-indigo-400 bg-indigo-950/30">Professional</th>
                  <th className="text-center px-4 py-4 text-sm font-semibold text-white">Business</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-900/30 transition-colors">
                    <td className="px-6 py-3.5 text-sm text-slate-300">{row.feature}</td>
                    <td className="text-center px-4 py-3.5 text-sm text-slate-400">{row.starter}</td>
                    <td className="text-center px-4 py-3.5 text-sm text-slate-300 bg-indigo-950/20">{row.professional}</td>
                    <td className="text-center px-4 py-3.5 text-sm text-slate-400">{row.business}</td>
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
