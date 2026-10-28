'use client';

import Link from 'next/link';
import { Image as ImageIcon } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatRelativeTime } from '@/lib/format';
import type { DashboardSession } from './types';

interface RecentSessionsProps {
  sessions: DashboardSession[];
}

export function RecentSessions({ sessions }: RecentSessionsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Sessions</CardTitle>
        <Link
          href="/dashboard/sessions"
          className="text-xs font-medium text-primary hover:underline"
        >
          VIEW ALL
        </Link>
      </CardHeader>

      {sessions.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-foreground-muted">
            Belum ada sesi.
          </p>
          <Link
            href="/dashboard/stations"
            className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
          >
            Start a Session
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-foreground-muted">
                <th className="pb-2 pr-4 font-semibold">Session</th>
                <th className="pb-2 pr-4 font-semibold">Customer</th>
                <th className="pb-2 pr-4 font-semibold">Status</th>
                <th className="pb-2 pr-4 font-semibold">Gallery</th>
                <th className="pb-2 text-right font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sessions.map((session) => (
                <tr key={session.id}>
                  <td className="py-3 pr-4">
                    <Link
                      href={`/dashboard/sessions/${session.id}`}
                      className="font-mono text-foreground hover:text-primary"
                    >
                      {session.code}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-foreground-secondary">
                    {session.customerName || 'Guest'}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={session.status} />
                  </td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary">
                      <ImageIcon className="h-3.5 w-3.5" />
                      {session.galleryOpened
                        ? 'Opened'
                        : session.galleryTokenIssued
                          ? 'Issued'
                          : 'No token'}
                    </span>
                  </td>
                  <td className="py-3 text-right text-xs text-foreground-muted">
                    {formatRelativeTime(session.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
