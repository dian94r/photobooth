"use client";

import { useState } from "react";
import { createPackageSchema } from "@photobooth/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import {
  BusinessList,
  ErrorNotice,
  Field,
  amountText,
  request,
  toMinor,
  type PackageRow,
} from "./business-ui";

export function PackageEditor({
  row,
  onSaved,
}: {
  row?: PackageRow;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <Button
        variant={row ? "secondary" : "primary"}
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        {row ? "Edit Package" : "Create Package"}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title={row ? "Edit package" : "Create package"}
        description="Price changes apply only to new orders. Existing order snapshots are preserved."
      >
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            const form = new FormData(event.currentTarget);
            try {
              const currency = String(form.get("currency"))
                .trim()
                .toUpperCase();
              const payload = createPackageSchema.parse({
                name: form.get("name"),
                description: form.get("description") || null,
                price_minor: toMinor(String(form.get("amount")), currency),
                currency,
                session_limit: Number(form.get("session_limit")),
                photos_per_session: Number(form.get("photos_per_session")),
                print_copies: Number(form.get("print_copies")),
                retention_days: Number(form.get("retention_days")),
                is_active: row?.is_active ?? true,
              });
              setBusy(true);
              await request(`/api/packages${row ? `/${row.id}` : ""}`, {
                method: row ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              setOpen(false);
              onSaved();
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Unable to save package.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Package name">
            <Input
              name="name"
              required
              maxLength={120}
              defaultValue={row?.name}
            />
          </Field>
          <Field label="Description">
            <Input name="description" defaultValue={row?.description ?? ""} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Price (currency amount)">
              <Input
                name="amount"
                inputMode="decimal"
                required
                defaultValue={
                  row ? amountText(row.price_minor, row.currency) : ""
                }
              />
            </Field>
            <Field label="Currency code">
              <Input
                name="currency"
                required
                minLength={3}
                maxLength={3}
                defaultValue={row?.currency ?? "IDR"}
              />
            </Field>
            {[
              {
                name: "session_limit",
                label: "Session limit",
                value: row?.session_limit ?? 1,
                min: 1,
              },
              {
                name: "photos_per_session",
                label: "Photos per session",
                value: row?.photos_per_session ?? 3,
                min: 1,
              },
              {
                name: "print_copies",
                label: "Print copies",
                value: row?.print_copies ?? 1,
                min: 0,
              },
              {
                name: "retention_days",
                label: "Retention days",
                value: row?.retention_days ?? 30,
                min: 1,
              },
            ].map((field) => (
              <Field key={field.name} label={field.label}>
                <Input
                  name={field.name}
                  type="number"
                  min={field.min}
                  step="1"
                  required
                  defaultValue={field.value}
                />
              </Field>
            ))}
          </div>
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
              {busy ? "Saving..." : "Save Package"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function PackagesContent() {
  return (
    <BusinessList
      kind="packages"
      create={(done) => <PackageEditor onSaved={done} />}
    />
  );
}
