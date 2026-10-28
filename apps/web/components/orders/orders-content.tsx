"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createOrderSchema } from "@photobooth/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import {
  BusinessList,
  ErrorNotice,
  Field,
  Pagination,
  ResourceState,
  money,
  request,
  selectClass,
  useResource,
  type PackageRow,
} from "@/components/packages/business-ui";

function RecordPicker({
  kind,
  value,
  onChange,
}: {
  kind: "packages" | "customers" | "events";
  value: string;
  onChange: (id: string, row?: PackageRow) => void;
}) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const params = new URLSearchParams({
    page: String(page),
    limit: "20",
    search,
    is_active: "true",
  });
  const { data, error, loading } = useResource<{
    packages?: PackageRow[];
    customers?: { id: string; name: string }[];
    events?: { id: string; name: string }[];
    total: number;
  }>(`/api/${kind}?${params}`, refresh);
  const rows: { id: string; name: string }[] = data?.[kind] ?? [];
  return (
    <fieldset className="space-y-2 rounded-xl border border-border p-3">
      <legend className="px-1 text-sm font-medium">
        {kind === "packages"
          ? "Package (required)"
          : kind === "customers"
             ? "Customer (required)"
            : "Event (optional)"}
      </legend>
      <div className="flex gap-2">
        <Input
          aria-label={`Search ${kind}`}
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={`Search ${kind}`}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setSearch(searchInput.trim());
            setPage(1);
          }}
        >
          Find
        </Button>
      </div>
      <ResourceState
        loading={loading}
        error={error}
        empty={!rows.length}
        retry={() => setRefresh((value) => value + 1)}
      >
        <select
          className={selectClass}
          aria-label={`Select ${kind}`}
          value={rows.some((row) => row.id === value) ? value : ""}
          onChange={(event) => {
            const row = rows.find((row) => row.id === event.target.value);
            onChange(
              event.target.value,
              data?.packages?.find((item) => item.id === event.target.value),
            );
          }}
        >
          <option value="">Select a record</option>
          {rows.map((row) => {
            const packageRow = data?.packages?.find(item => item.id === row.id);
            return (
            <option key={row.id} value={row.id}>
              {row.name}
              {packageRow
                ? ` · ${money(packageRow.price_minor, packageRow.currency)}`
                : ""}
            </option>
            );
          })}
        </select>
      </ResourceState>
      {value && (
        <div className="flex items-center justify-between gap-2 text-xs text-foreground-secondary">
          <span className="break-all">Selected ID: {value}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange("")}
          >
            Clear
          </Button>
        </div>
      )}
      {data && !loading && !error && (
        <Pagination page={page} total={data.total} onPage={setPage} />
      )}
    </fieldset>
  );
}

function OrderCreator({ onSaved }: { onSaved: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [packageId, setPackageId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [eventId, setEventId] = useState("");
  const [selectedPackage, setSelectedPackage] = useState<PackageRow>();
  const [key, setKey] = useState("");
  return (
    <>
      <Button
        onClick={() => {
          setPackageId("");
          setCustomerId("");
          setEventId("");
          setSelectedPackage(undefined);
          setKey(crypto.randomUUID());
          setError("");
          setOpen(true);
        }}
      >
        Create Order
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title="Create order"
        description="The server captures the package price and calculates the total. No payment is collected."
      >
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            const form = new FormData(event.currentTarget);
            try {
              const payload = createOrderSchema.parse({
                package_id: packageId,
                 customer_id: customerId,
                event_id: eventId || null,
                quantity: Number(form.get("quantity")),
                notes: form.get("notes") || null,
                idempotency_key: key,
              });
              setBusy(true);
              const result = await request<{ order: { id: string } }>(
                "/api/orders",
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload),
                },
              );
              setOpen(false);
              onSaved();
              router.push(`/dashboard/orders/${result.order.id}`);
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Unable to create order.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <RecordPicker
            kind="packages"
            value={packageId}
            onChange={(id, row) => {
              setPackageId(id);
              setSelectedPackage(row);
            }}
          />
          {selectedPackage && (
            <div className="rounded-xl bg-surface-muted p-3 text-sm text-foreground-secondary">
              <p className="font-medium text-foreground">
                {selectedPackage.name}:{" "}
                {money(selectedPackage.price_minor, selectedPackage.currency)}{" "}
                per package
              </p>
              <p>
                {selectedPackage.session_limit} sessions ·{" "}
                {selectedPackage.photos_per_session} photos per session ·{" "}
                {selectedPackage.print_copies} print copies ·{" "}
                {selectedPackage.retention_days} retention days
              </p>
              <p className="mt-2">
                Informational price only. The saved order total is
                authoritative.
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <RecordPicker
              kind="customers"
              value={customerId}
              onChange={setCustomerId}
            />
            <RecordPicker kind="events" value={eventId} onChange={setEventId} />
          </div>
          <Field label="Quantity">
            <Input
              name="quantity"
              type="number"
              min="1"
              step="1"
              required
              defaultValue="1"
            />
          </Field>
          <Field label="Notes">
            <Input name="notes" />
          </Field>
          {error && <ErrorNotice error={error} />}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !packageId}>
              {busy ? "Creating..." : "Create Order"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function OrdersContent() {
  return (
    <BusinessList
      kind="orders"
      create={(done) => <OrderCreator onSaved={done} />}
    />
  );
}
