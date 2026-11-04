"use client";

import { useState } from "react";
import { useNavigationData } from "@/components/layout/navigation-feedback";
import Link from "next/link";
import { updateOrderSchema } from "@photobooth/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  ErrorNotice,
  Field,
  ResourceState,
  StateLabel,
  money,
  request,
  selectClass,
  useResource,
  type OrderRow,
} from "@/components/packages/business-ui";

function OrderAction({
  row,
  payment,
  onSaved,
}: {
  row: OrderRow & { revision: number };
  payment?: boolean;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [target, setTarget] = useState("");
  const statusOptions =
    row.status === "PENDING"
      ? ["CONFIRMED", "CANCELLED"]
      : row.status === "CONFIRMED"
        ? ["COMPLETED", "CANCELLED"]
        : [];
  const options = payment
    ? row.payment_status === "UNPAID"
      ? ["PAID"]
      : row.payment_status === "PAID"
        ? ["REFUNDED"]
        : []
    : statusOptions;
  if (!options.length) return null;
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError("");
          setTarget(options[0]);
          setOpen(true);
        }}
      >
        {payment ? "Record Payment" : "Change Status"}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title={payment ? "Record manual payment status" : "Change order status"}
        description={
          payment
            ? "This records a payment or refund already performed outside this platform. It does not charge a customer or initiate a refund."
            : "The server validates the transition and rejects stale changes."
        }
      >
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            const form = new FormData(event.currentTarget);
            try {
              const payload = updateOrderSchema.parse({
                expected_revision: row.revision,
                ...(payment ? { payment_status: target } : { status: target }),
                reason: String(form.get("reason")).trim(),
              });
              setBusy(true);
              await request(`/api/orders/${row.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              setOpen(false);
              onSaved();
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Unable to update order.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field
            label={payment ? "New manual payment status" : "New order status"}
          >
            <select
              className={selectClass}
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            >
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>
          <Field label="Reason / external reference">
            <Input
              name="reason"
              required
              minLength={3}
              maxLength={500}
              placeholder={
                payment
                  ? "Bank transfer reference or refund receipt"
                  : "Reason for this status change"
              }
            />
          </Field>
          <label className="flex items-start gap-3 text-sm text-foreground-secondary">
            <input className="mt-1" type="checkbox" required />
            {payment
              ? "I confirm this payment or refund has already occurred outside this platform and I am only recording it."
              : "I confirm this order status change."}
          </label>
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
            <Button type="submit" disabled={busy}>
              {busy
                ? "Saving..."
                : payment
                  ? "Record Status"
                  : "Confirm Change"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

function NotesEditor({
  row,
  onSaved,
}: {
  row: OrderRow & { revision: number };
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Edit Notes
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title="Edit order notes"
      >
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            const form = new FormData(event.currentTarget);
            try {
              const payload = updateOrderSchema.parse({
                expected_revision: row.revision,
                notes: form.get("notes") || null,
              });
              setBusy(true);
              await request(`/api/orders/${row.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              setOpen(false);
              onSaved();
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Unable to save notes.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Notes">
            <Input name="notes" defaultValue={row.notes ?? ""} />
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
            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save Notes"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function OrderDetail({ id }: { id: string }) {
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error } = useResource<{
    order: OrderRow & { revision: number };
  }>(`/api/orders/${id}`, refresh);
  const row = data?.order;
  useNavigationData({ loading, error, hasData: !!row });
  const reload = () => setRefresh((value) => value + 1);
  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/orders"
        className="text-sm text-primary hover:underline"
      >
        Back to Orders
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
                  Order {row.order_number || row.id.slice(0, 8)}
                </h1>
                <div className="mt-2 flex gap-2">
                  <StateLabel>{row.status}</StateLabel>
                  <StateLabel>{row.payment_status}</StateLabel>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <NotesEditor row={row} onSaved={reload} />
                <OrderAction row={row} onSaved={reload} />
                <OrderAction row={row} payment onSaved={reload} />
              </div>
            </div>
            <Card className="p-6">
              <h2 className="font-semibold text-foreground">
                Saved order total
              </h2>
              <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">
                {money(row.total_minor, row.currency)}
              </p>
              <p className="mt-1 text-sm text-foreground-secondary">
                {row.quantity} package(s) · {row.currency} · Server-calculated
                immutable pricing
              </p>
              <dl className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-foreground-secondary">
                    Customer
                  </dt>
                  <dd className="mt-1">
                    {row.customer_id ? (
                      <Link
                        className="text-primary hover:underline"
                        href={`/dashboard/customers/${row.customer_id}`}
                      >
                        {row.customers?.name || row.customer_id}
                      </Link>
                    ) : (
                      "No customer"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-foreground-secondary">Event</dt>
                  <dd className="mt-1">
                    {row.event_id ? (
                      <Link
                        className="text-primary hover:underline"
                        href={`/dashboard/events/${row.event_id}`}
                      >
                        {row.events?.name || row.event_id}
                      </Link>
                    ) : (
                      "No event"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-foreground-secondary">Created</dt>
                  <dd className="mt-1 text-sm">
                    {new Date(row.created_at).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-foreground-secondary">
                    Payment recorded at
                  </dt>
                  <dd className="mt-1 text-sm">
                    {row.paid_at
                      ? new Date(row.paid_at).toLocaleString()
                      : "Not recorded"}
                  </dd>
                </div>
              </dl>
            </Card>
            <Card className="p-6">
              <h2 className="font-semibold text-foreground">
                Immutable package snapshot
              </h2>
              <p className="mt-1 text-sm text-foreground-secondary">
                Captured when this order was created. Changes to the live
                package do not alter these terms.
              </p>
              <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                {Object.entries(row.package_snapshot ?? {})
                  .filter(([key]) =>
                    [
                      "name",
                      "description",
                      "price_minor",
                      "currency",
                      "session_limit",
                      "photos_per_session",
                      "print_copies",
                      "retention_days",
                    ].includes(key),
                  )
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-sm capitalize text-foreground-secondary">
                        {key.replaceAll("_", " ")}
                      </dt>
                      <dd className="mt-1 break-words text-sm text-foreground">
                        {key === "price_minor" && typeof value === "number"
                          ? money(value, row.currency)
                          : typeof value === "string" ||
                              typeof value === "number"
                            ? String(value)
                            : "Not provided"}
                      </dd>
                    </div>
                  ))}
              </dl>
              {row.package_id && (
                <Link
                  href={`/dashboard/packages/${row.package_id}`}
                  className="mt-5 inline-block text-sm text-primary hover:underline"
                >
                  View current package
                </Link>
              )}
            </Card>
            <Card className="p-6">
              <h2 className="font-semibold text-foreground">Notes</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-foreground-secondary">
                {row.notes || "No notes."}
              </p>
            </Card>
            <p className="text-sm text-foreground-secondary">
              Payment statuses are administrative records only. No payment
              gateway transaction is initiated by this platform.
            </p>
          </>
        )}
      </ResourceState>
    </div>
  );
}
