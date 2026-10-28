"use client";

import { useState } from "react";
import { createCustomerSchema } from "@photobooth/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import {
  BusinessList,
  ErrorNotice,
  Field,
  request,
  type CustomerRow,
} from "@/components/packages/business-ui";

export function CustomerEditor({
  row,
  onSaved,
}: {
  row?: CustomerRow;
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
        {row ? "Edit Customer" : "Create Customer"}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title={row ? "Edit customer" : "Create customer"}
      >
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            const form = new FormData(event.currentTarget);
            try {
              const payload = createCustomerSchema.parse({
                name: form.get("name"),
                email: form.get("email") || null,
                phone: form.get("phone") || null,
                notes: form.get("notes") || null,
                is_active: row?.is_active ?? true,
              });
              setBusy(true);
              await request(`/api/customers${row ? `/${row.id}` : ""}`, {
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
                  : "Unable to save customer.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Customer name">
            <Input
              name="name"
              required
              maxLength={120}
              defaultValue={row?.name}
            />
          </Field>
          <Field label="Email">
            <Input name="email" type="email" defaultValue={row?.email ?? ""} />
          </Field>
          <Field label="Phone">
            <Input name="phone" type="tel" defaultValue={row?.phone ?? ""} />
          </Field>
          <Field label="Notes">
            <Input name="notes" defaultValue={row?.notes ?? ""} />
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
              {busy ? "Saving..." : "Save Customer"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function CustomersContent() {
  return (
    <BusinessList
      kind="customers"
      create={(done) => <CustomerEditor onSaved={done} />}
    />
  );
}
