"use client";

import { useState } from "react";
import { useNavigationData } from "@/components/layout/navigation-feedback";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import {
  ErrorNotice,
  ResourceState,
  StateLabel,
  money,
  request,
  useResource,
  type PackageRow,
} from "./business-ui";
import { PackageEditor } from "./packages-content";

export function ArchiveAction({
  kind,
  id,
  active,
  onSaved,
}: {
  kind: "packages" | "customers";
  id: string;
  active: boolean;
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
        {active ? "Archive" : "Restore"}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title={`${active ? "Archive" : "Restore"} record`}
        description={
          active
            ? "Archived records are unavailable for new orders. Existing history is retained."
            : "This record will be available for new orders again."
        }
      >
        <div className="space-y-4">
          {error && <ErrorNotice error={error} />}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await request(`/api/${kind}/${id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ is_active: !active }),
                  });
                  setOpen(false);
                  onSaved();
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : "Unable to update record.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy
                ? "Saving..."
                : active
                  ? "Confirm Archive"
                  : "Restore Record"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

export function PackageDetail({ id }: { id: string }) {
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error } = useResource<{ package: PackageRow }>(
    `/api/packages/${id}`,
    refresh,
  );
  const row = data?.package;
  useNavigationData({ loading, error, hasData: !!row });
  const reload = () => setRefresh((value) => value + 1);
  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/packages"
        className="text-sm text-primary hover:underline"
      >
        Back to Packages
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
                <PackageEditor row={row} onSaved={reload} />
                <ArchiveAction
                  kind="packages"
                  id={row.id}
                  active={row.is_active}
                  onSaved={reload}
                />
              </div>
            </div>
            <Card className="p-6">
              <h2 className="font-semibold text-foreground">Package details</h2>
              <p className="mt-2 text-sm text-foreground-secondary">
                {row.description || "No description provided."}
              </p>
              <dl className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Price", money(row.price_minor, row.currency)],
                  ["Session limit", row.session_limit],
                  ["Photos per session", row.photos_per_session],
                  ["Print copies", row.print_copies],
                  ["Retention days", row.retention_days],
                  ["Currency", row.currency],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-foreground-secondary">
                      {label}
                    </dt>
                    <dd className="mt-1 font-semibold text-foreground tabular-nums">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
            <p className="text-sm text-foreground-secondary">
              Editing this package does not change existing orders or their
              pricing snapshots.
            </p>
          </>
        )}
      </ResourceState>
    </div>
  );
}
