"use client";

import { useState } from "react";
import { useNavigationData } from "@/components/layout/navigation-feedback";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import {
  ErrorNotice,
  Pagination,
  ResourceState,
  StateLabel,
  money,
  useResource,
  type CustomerRow,
  type OrderRow,
} from "@/components/packages/business-ui";
import { ArchiveAction } from "@/components/packages/package-detail";
import { CustomerEditor } from "./customers-content";

export function CustomerDetail({ id }: { id: string }) {
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const { data, loading, error } = useResource<{ customer: CustomerRow }>(
    `/api/customers/${id}`,
    refresh,
  );
  const orders = useResource<{ orders: OrderRow[]; total: number }>(
    `/api/orders?customer_id=${encodeURIComponent(id)}&page=${page}&limit=20`,
    refresh,
  );
  const row = data?.customer;
  useNavigationData({ loading, error, hasData: !!row });
  const reload = () => setRefresh((value) => value + 1);
  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/customers"
        className="text-sm text-primary hover:underline"
      >
        Back to Customers
      </Link>
      <ResourceState
        loading={loading && !row}
        variant="detail"
        error={error}
        empty={!row}
        retry={reload}
      >
        {row && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  {row.name}
                </h1>
                <div className="mt-2">
                  <StateLabel>
                    {row.is_active ? "Active" : "Archived"}
                  </StateLabel>
                </div>
              </div>
              <div className="flex gap-2">
                <CustomerEditor row={row} onSaved={reload} />
                <ArchiveAction
                  kind="customers"
                  id={row.id}
                  active={row.is_active}
                  onSaved={reload}
                />
              </div>
            </div>
            <Card className="p-6">
              <h2 className="font-semibold text-foreground">Contact details</h2>
              <dl className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-foreground-secondary">Email</dt>
                  <dd className="mt-1 break-all text-foreground">
                    {row.email || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-foreground-secondary">Phone</dt>
                  <dd className="mt-1 text-foreground">
                    {row.phone || "Not provided"}
                  </dd>
                </div>
              </dl>
              <h3 className="mt-6 text-sm text-foreground-secondary">Notes</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                {row.notes || "No notes."}
              </p>
            </Card>
            <Card className="overflow-hidden">
              <h2 className="border-b border-border p-5 font-semibold text-foreground">
                Order history
              </h2>
              <ResourceState
                loading={orders.loading && !orders.data}
                error={orders.error}
                empty={!orders.data?.orders.length}
                retry={reload}
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="bg-surface-muted text-foreground-secondary">
                      <tr>
                        <th className="px-5 py-3">Order</th>
                        <th className="px-5 py-3">Created</th>
                        <th className="px-5 py-3">Total</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Payment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {orders.data?.orders.map((order) => (
                        <tr key={order.id}>
                          <td className="px-5 py-4">
                            <Link
                              href={`/dashboard/orders/${order.id}`}
                              className="text-primary hover:underline"
                            >
                              {order.order_number || order.id.slice(0, 8)}
                            </Link>
                          </td>
                          <td className="px-5 py-4">
                            {new Date(order.created_at).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-4 tabular-nums">
                            {money(order.total_minor, order.currency)}
                          </td>
                          <td className="px-5 py-4">
                            <StateLabel>{order.status}</StateLabel>
                          </td>
                          <td className="px-5 py-4">
                            <StateLabel>{order.payment_status}</StateLabel>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ResourceState>
              {orders.data && !orders.loading && !orders.error && (
                <Pagination
                  page={page}
                  total={orders.data.total}
                  onPage={setPage}
                />
              )}
            </Card>
          </>
        )}
      </ResourceState>
    </div>
  );
}
