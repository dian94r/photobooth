"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DashboardSkeleton } from "@/components/ui/dashboard-skeleton";
import { useNavigationData } from "@/components/layout/navigation-feedback";

export const selectClass =
  "h-10 w-full rounded-xl border border-border bg-input px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
export interface PackageRow {
  id: string;
  name: string;
  description: string | null;
  price_minor: number;
  currency: string;
  session_limit: number;
  photos_per_session: number;
  print_copies: number;
  retention_days: number;
  is_active: boolean;
}
export interface CustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  is_active: boolean;
}
export interface OrderRow {
  id: string;
  order_number?: string;
  customer_id: string | null;
  package_id: string | null;
  event_id: string | null;
  quantity: number;
  total_minor: number;
  currency: string;
  status: string;
  payment_status: string;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  package_snapshot: Record<string, unknown>;
  customers?: { name: string } | null;
  packages?: { name: string } | null;
  events?: { name: string } | null;
}

export async function request<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Request failed. Please try again.");
  return result as T;
}

export function currencyDigits(currency: string) {
  if (!/^[A-Z]{3}$/.test(currency))
    throw new Error("Use a three-letter currency code.");
  const digits = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits;
  if (digits === undefined)
    throw new Error("Unable to determine currency precision.");
  return digits;
}

export function toMinor(amount: string, currency: string): number {
  const digits = currencyDigits(currency);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (!match || (match[2]?.length ?? 0) > digits)
    throw new Error(
      `Enter a non-negative amount with at most ${digits} decimal places for ${currency}.`,
    );
  const minor =
    BigInt(match[1]) * 10n ** BigInt(digits) +
    BigInt((match[2] ?? "").padEnd(digits, "0") || "0");
  if (minor > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Amount is too large.");
  return Number(minor);
}

export function amountText(minor: number, currency: string) {
  const digits = currencyDigits(currency);
  const text = String(minor).padStart(digits + 1, "0");
  return digits ? `${text.slice(0, -digits)}.${text.slice(-digits)}` : text;
}

export function money(minor: number, currency: string) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency }).format(
    minor / 10 ** currencyDigits(currency),
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium text-foreground">
      {label}
      {children}
    </label>
  );
}
export function ErrorNotice({ error }: { error: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error"
    >
      {error}
    </p>
  );
}
export function StateLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex rounded-lg border border-border bg-surface-muted px-2 py-1 text-xs font-medium text-foreground-secondary">
      {children}
    </span>
  );
}
export function Pagination({
  page,
  total,
  limit = 20,
  onPage,
}: {
  page: number;
  total: number;
  limit?: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-foreground-secondary">
      <span>
        {total.toLocaleString()} matching records · Page {page} of{" "}
        {Math.max(1, Math.ceil(total / limit))}
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page * limit >= total}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function useResource<T>(url: string, refresh: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [dataUrl, setDataUrl] = useState("");
  const [settledKey, setSettledKey] = useState("");
  const key = `${refresh}:${url}`;
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    request<T>(url, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) { setData(result); setDataUrl(url); }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error ? error.message : "Unable to load records.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) { setSettledKey(key); setLoading(false); }
      });
    return () => controller.abort();
  }, [url, key]);
  return { data: dataUrl === url ? data : null, error: settledKey === key ? error : "", loading: loading || settledKey !== key };
}

export function ResourceState({
  loading,
  error,
  empty,
  retry,
  children,
  variant = "table",
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  retry: () => void;
  children: ReactNode;
  variant?: "table" | "detail";
}) {
  if (loading)
    return <DashboardSkeleton variant={variant} />;
  if (error)
    return (
      <div className="space-y-3 p-6">
        <ErrorNotice error={error} />
        <Button variant="secondary" onClick={retry}>
          Try Again
        </Button>
      </div>
    );
  if (empty)
    return (
      <div className="p-10 text-center">
        <h2 className="font-semibold text-foreground">No matching records</h2>
        <p className="mt-2 text-sm text-foreground-secondary">
          Adjust your search or filters, or create a new record.
        </p>
      </div>
    );
  return <>{children}</>;
}

export function BusinessList({
  kind,
  create,
}: {
  kind: "packages" | "customers" | "orders";
  create: (done: () => void) => ReactNode;
}) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [payment, setPayment] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const params = new URLSearchParams({
    page: String(page),
    limit: "20",
    search,
  });
  if (filter) params.set(kind === "orders" ? "status" : "is_active", filter);
  if (payment) params.set("payment_status", payment);
  const { data, loading, error } = useResource<{
    packages?: PackageRow[];
    customers?: CustomerRow[];
    orders?: OrderRow[];
    total: number;
  }>(`/api/${kind}?${params}`, refresh);
  useNavigationData({ loading, error, hasData: data !== null });
  const rows = data?.[kind] ?? [];
  const title = kind[0].toUpperCase() + kind.slice(1);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{title}</h1>
          <p className="text-sm text-foreground-secondary">
            {kind === "packages"
              ? "Manage pricing and included services."
              : kind === "customers"
                ? "Manage customer contacts and their business history."
                : "Manage orders and manually recorded payments."}
          </p>
        </div>
        {create(() => setRefresh((value) => value + 1))}
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(searchInput.trim());
          setPage(1);
        }}
      >
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <Field label="Search">
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={
                kind === "customers"
                  ? "Name, email or phone"
                  : kind === "packages"
                    ? "Package name"
                    : "Order number"
              }
            />
          </Field>
        </div>
        <Button variant="secondary" type="submit">
          Search
        </Button>
        <div className="w-40">
          <Field label="Status">
            <select
              className={selectClass}
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {kind === "orders" ? (
                ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map(
                  (status) => <option key={status}>{status}</option>,
                )
              ) : (
                <>
                  <option value="true">Active</option>
                  <option value="false">Archived</option>
                </>
              )}
            </select>
          </Field>
        </div>
        {kind === "orders" && (
          <div className="w-40">
            <Field label="Payment">
              <select
                className={selectClass}
                value={payment}
                onChange={(event) => {
                  setPayment(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All payments</option>
                {["UNPAID", "PAID", "REFUNDED"].map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </Field>
          </div>
        )}
      </form>
      <Card className="overflow-hidden">
        <ResourceState
          loading={loading && !data}
          error={error}
          empty={!rows.length}
          retry={() => setRefresh((value) => value + 1)}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-foreground-secondary">
                <tr>
                  {(kind === "packages"
                    ? ["Package", "Price", "Included", "Status", ""]
                    : kind === "customers"
                      ? ["Customer", "Email", "Phone", "Status", ""]
                      : ["Order", "Customer", "Total", "Status", "Payment", ""]
                  ).map((heading, index) => (
                    <th
                      key={index}
                      scope="col"
                      className="px-5 py-3 font-medium"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.id} className="text-foreground">
                    {"price_minor" in row ? (
                      <>
                        <td className="px-5 py-4 font-medium">{row.name}</td>
                        <td className="px-5 py-4 tabular-nums">
                          {money(row.price_minor, row.currency)}
                        </td>
                        <td className="px-5 py-4 text-foreground-secondary">
                          {row.session_limit} sessions ·{" "}
                          {row.photos_per_session} photos · {row.print_copies}{" "}
                          prints
                        </td>
                        <td className="px-5 py-4">
                          <StateLabel>
                            {row.is_active ? "Active" : "Archived"}
                          </StateLabel>
                        </td>
                      </>
                    ) : "email" in row ? (
                      <>
                        <td className="px-5 py-4 font-medium">{row.name}</td>
                        <td className="px-5 py-4">
                          {row.email || "Not provided"}
                        </td>
                        <td className="px-5 py-4">
                          {row.phone || "Not provided"}
                        </td>
                        <td className="px-5 py-4">
                          <StateLabel>
                            {row.is_active ? "Active" : "Archived"}
                          </StateLabel>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-5 py-4 font-medium">
                          {row.order_number || row.id.slice(0, 8)}
                        </td>
                        <td className="px-5 py-4">
                          {row.customers?.name || "No customer"}
                        </td>
                        <td className="px-5 py-4 tabular-nums">
                          {money(row.total_minor, row.currency)}
                        </td>
                        <td className="px-5 py-4">
                          <StateLabel>{row.status}</StateLabel>
                        </td>
                        <td className="px-5 py-4">
                          <StateLabel>{row.payment_status}</StateLabel>
                        </td>
                      </>
                    )}
                    <td className="px-5 py-4">
                      <Link
                        className="font-medium text-primary hover:underline"
                        href={`/dashboard/${kind}/${row.id}`}
                      >
                        Details<span className="sr-only"> for {row.id}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ResourceState>
        {data && !loading && !error && (
          <Pagination page={page} total={data.total} onPage={setPage} />
        )}
      </Card>
    </div>
  );
}
