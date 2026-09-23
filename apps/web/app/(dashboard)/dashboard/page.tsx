import React from 'react';
import Link from 'next/link';
import { requireAuth } from '@/lib/supabase/server';
import { LogoutButton } from '@/components/LogoutButton';

export default async function DashboardPage() {
  const { user } = await requireAuth();

  return (
    <div className="p-8 space-y-8 bg-slate-950 min-h-screen text-slate-100">
      {/* Top Banner */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Platform Command Center</h1>
          <p className="text-slate-400 text-sm mt-1">Tenant: Luminary Studio Experience &bull; Active Event: Tech Innovation Gala 2026</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 px-4 py-2 bg-slate-900/80 border border-slate-800 rounded-xl">
            <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
              {user.email?.charAt(0).toUpperCase()}
            </div>
            <div className="text-sm">
              <div className="text-white font-medium leading-none">{user.user_metadata?.full_name || 'Operator'}</div>
              <div className="text-slate-400 text-xs mt-1">{user.email}</div>
            </div>
          </div>
          <LogoutButton />
          <Link
            href="/booth/sta-alpha"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-medium text-white shadow-lg shadow-indigo-600/20 transition flex items-center gap-2"
          >
            <span>Launch Booth Station</span>
            <span>&rarr;</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Stations</div>
          <div className="text-3xl font-extrabold text-emerald-400 mt-2">2 / 2</div>
          <div className="text-xs text-slate-500 mt-1">100% Heartbeat Uptime</div>
        </div>

        <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sessions Today</div>
          <div className="text-3xl font-extrabold text-white mt-2">148</div>
          <div className="text-xs text-emerald-400 mt-1">+12% from yesterday</div>
        </div>

        <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Physical Prints</div>
          <div className="text-3xl font-extrabold text-sky-400 mt-2">162</div>
          <div className="text-xs text-slate-500 mt-1">14 reprints recorded</div>
        </div>

        <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Gallery Downloads</div>
          <div className="text-3xl font-extrabold text-violet-400 mt-2">389</div>
          <div className="text-xs text-slate-500 mt-1">Token conversion 94%</div>
        </div>
      </div>

      {/* Main Grid: Stations & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Stations Status */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
            <h2 className="text-lg font-bold text-white mb-4">Station Fleet Status</h2>
            <div className="divide-y divide-slate-800/80">
              <div className="py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-3 h-3 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
                  <div>
                    <div className="font-semibold text-white">Main Hall - Station Alpha</div>
                    <div className="text-xs text-slate-400">Canon EOS R6 Mark II &bull; DNP DS620 (Ready)</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-medium rounded-lg border border-emerald-500/20">READY</span>
                  <Link href="/booth/sta-alpha" className="text-xs text-indigo-400 hover:underline">Open Station</Link>
                </div>
              </div>

              <div className="py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-3 h-3 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
                  <div>
                    <div className="font-semibold text-white">VIP Lounge - Station Beta</div>
                    <div className="text-xs text-slate-400">Logitech HD C920 &bull; DNP DS620 (Ready)</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-medium rounded-lg border border-emerald-500/20">READY</span>
                  <Link href="/booth/sta-beta" className="text-xs text-indigo-400 hover:underline">Open Station</Link>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Sessions */}
          <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white">Recent Photobooth Sessions</h2>
              <Link href="/sessions" className="text-xs text-indigo-400 hover:underline">View All &rarr;</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase text-slate-400 border-b border-slate-800">
                    <th className="pb-3">Session Code</th>
                    <th className="pb-3">Customer</th>
                    <th className="pb-3">Station</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Token</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  <tr>
                    <td className="py-3.5 font-mono text-white">GLA-8842</td>
                    <td>Jordan & Maya Taylor</td>
                    <td>Station Alpha</td>
                    <td><span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-xs rounded">COMPLETED</span></td>
                    <td className="text-xs font-mono text-indigo-400">gala-vip-sample...</td>
                    <td className="text-right">
                      <button className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">Reprint</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 font-mono text-white">GLA-8841</td>
                    <td>Dr. Sarah Chen</td>
                    <td>Station Alpha</td>
                    <td><span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-xs rounded">COMPLETED</span></td>
                    <td className="text-xs font-mono text-indigo-400">gala-vip-8841...</td>
                    <td className="text-right">
                      <button className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">Reprint</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Col: Print Spooler & Audit Feed */}
        <div className="space-y-6">
          <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
            <h2 className="text-lg font-bold text-white mb-4">Print Spooler Monitor</h2>
            <div className="space-y-3">
              <div className="p-3 bg-slate-800/50 rounded-xl border border-slate-700/60 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400 font-mono">Job #PJ-9901 &bull; 1 copy</div>
                  <div className="text-sm font-semibold text-white">Session GLA-8842</div>
                </div>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs rounded">PRINTED</span>
              </div>
              <div className="p-3 bg-slate-800/50 rounded-xl border border-slate-700/60 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400 font-mono">Job #PJ-9900 &bull; 2 copies</div>
                  <div className="text-sm font-semibold text-white">Session GLA-8841</div>
                </div>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs rounded">PRINTED</span>
              </div>
            </div>
          </div>

          <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl">
            <h2 className="text-lg font-bold text-white mb-4">Security & Audit Feed</h2>
            <div className="space-y-3 text-xs text-slate-400 font-mono">
              <div className="border-l-2 border-indigo-500 pl-3">
                <div className="text-slate-300">PRINT_JOB_SUCCESS</div>
                <div className="text-slate-500">PJ-9901 &bull; DNP DS620 &bull; 2s ago</div>
              </div>
              <div className="border-l-2 border-emerald-500 pl-3">
                <div className="text-slate-300">SESSION_PROCESS</div>
                <div className="text-slate-500">GLA-8842 &bull; 3 photos composed &bull; 14s ago</div>
              </div>
              <div className="border-l-2 border-sky-500 pl-3">
                <div className="text-slate-300">STATION_HEARTBEAT</div>
                <div className="text-slate-500">sta-alpha &bull; status: READY &bull; 30s ago</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
