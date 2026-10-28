"use client";

import React, { useEffect, useState } from "react";

interface Photo {
  id: string;
  slot_index: number;
  url: string | null;
  file_name: string;
  width: number;
  height: number;
}

interface GalleryData {
  session_code: string;
  customer_name?: string | null;
  event_name: string;
  expires_at: string;
  photos: Photo[];
}

type GalleryState =
  | { status: "loading" }
  | { status: "success"; data: GalleryData }
  | { status: "error"; message: string }
  | { status: "expired"; message: string };

export default function GalleryPage({ params }: { params: { token: string } }) {
  const [state, setState] = useState<GalleryState>({ status: "loading" });

  useEffect(() => {
    const fetchGallery = async () => {
      try {
        const res = await fetch(`/api/gallery/${params.token}`);
        const json = await res.json();

        if (res.status === 410) {
          setState({ status: "expired", message: json.error });
          return;
        }

        if (!res.ok) {
          setState({
            status: "error",
            message: json.error || "Failed to load gallery.",
          });
          return;
        }

        setState({ status: "success", data: json });
      } catch {
        setState({
          status: "error",
          message: "Network error. Please try again.",
        });
      }
    };

    fetchGallery();
  }, [params.token]);

  if (state.status === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground-secondary">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <span className="text-sm font-medium">
            Verifying secure gallery token...
          </span>
        </div>
      </div>
    );
  }

  if (state.status === "expired" || state.status === "error") {
    const isExpired = state.status === "expired";
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6 bg-surface/60 p-8 rounded-3xl border border-rose-500/20 shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {isExpired ? "Gallery Access Expired" : "Gallery Not Found"}
            </h1>
            <p className="text-foreground-secondary text-sm mt-2">
              {isExpired
                ? "Per retention policy, access to this digital gallery has ended or the link has been revoked."
                : state.message}
            </p>
          </div>
          <div className="p-3 bg-accent/50 rounded-xl text-xs text-foreground-muted font-mono break-all">
            Token: {params.token}
          </div>
        </div>
      </div>
    );
  }

  const { data } = state;
  const expiresDate = new Date(data.expires_at);
  const daysLeft = Math.ceil(
    (expiresDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  );

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-12 space-y-10">
      {/* Header */}
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-8">
        <div>
          <span className="px-3 py-1 bg-primary/10 text-primary border border-primary/20 text-xs font-semibold rounded-full">
            {data.event_name}
          </span>
          <h1 className="text-3xl font-extrabold text-foreground mt-2">
            Your Digital Photobooth Gallery
          </h1>
          <p className="text-foreground-secondary text-sm mt-1">
            Session {data.session_code}
            {data.customer_name ? ` • ${data.customer_name}` : ""}
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs text-foreground-secondary">Available Until</div>
          <div className="text-sm font-semibold text-amber-400">
            {expiresDate.toLocaleDateString()}
          </div>
          {daysLeft > 0 && (
            <div className="text-xs text-foreground-muted mt-0.5">
              {daysLeft} day{daysLeft !== 1 ? "s" : ""} remaining
            </div>
          )}
        </div>
      </div>

      {/* Photos Grid */}
      {data.photos.length > 0 ? (
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {data.photos.map((photo, i) => (
            <div
              key={photo.id}
              className="group relative bg-surface rounded-2xl overflow-hidden border border-border shadow-xl"
            >
              {photo.url ? (
                <img
                  src={photo.url}
                  alt={`Photo ${i + 1}`}
                  className="w-full h-80 object-cover group-hover:scale-105 transition duration-300"
                />
              ) : (
                <div className="w-full h-80 bg-accent flex items-center justify-center text-foreground-muted text-sm">
                  Photo unavailable
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition p-4 flex items-end justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Shot #{i + 1}
                </span>
                {photo.url && (
                  <a
                    href={`/api/gallery/${encodeURIComponent(params.token)}/download/${encodeURIComponent(photo.id)}`}
                    download={photo.file_name}
                    className="px-3 py-1.5 bg-surface text-foreground text-xs font-bold rounded-lg shadow hover:bg-accent transition"
                  >
                    Download
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="max-w-4xl mx-auto text-center py-20 text-foreground-muted">
          <p>No photos are available in this gallery yet.</p>
        </div>
      )}

      {/* Strip Download Banner */}
      {data.photos.length > 0 && (
        <div className="max-w-4xl mx-auto p-8 bg-gradient-to-r from-background/40 via-background/30 to-surface border border-primary/30 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
          <div>
            <h2 className="text-xl font-bold text-foreground">
               Download Confirmed Photo
            </h2>
            <p className="text-foreground-secondary text-sm mt-1">
              Download the saved FINAL photo for printing or social sharing.
            </p>
          </div>
          <a
            href={`/api/gallery/${encodeURIComponent(params.token)}/download/${encodeURIComponent(data.photos[0].id)}`}
            download={data.photos[0].file_name}
            className="px-6 py-3.5 bg-gradient-to-r from-primary to-accent hover:from-primary hover:to-primary rounded-xl font-bold text-foreground shadow-lg shadow-primary/25 transition inline-block"
          >
            Download FINAL Photo
          </a>
        </div>
      )}
    </div>
  );
}
