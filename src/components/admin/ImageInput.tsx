"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { upload, uploadPresigned } from "@vercel/blob/client";
import { RiImageLine, RiUploadCloud2Line } from "react-icons/ri";
import { TextInput } from "./fields";
import { useUploadMode } from "./UploadModeProvider";

/**
 * Image path field with a preview and a direct-to-Vercel-Blob upload button.
 * Accepts either a /public path or an uploaded Blob URL.
 */
export function ImageInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
}) {
  const mode = useUploadMode();
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setProgress(0);
    try {
      // OIDC stores use presigned URLs; older stores use client tokens.
      const send = mode === "presigned" ? uploadPresigned : upload;
      const blob = await send(`portfolio/${file.name}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/upload",
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });
      onChange(blob.url);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setError(message || "The file couldn’t be uploaded.");
    } finally {
      setProgress(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const previewable = value.startsWith("/") || value.startsWith("https://");

  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[15px] font-semibold text-soft">{label}</span>
      <div className="flex gap-3">
        <span className="relative grid size-[92px] shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-surface text-faint">
          {previewable ? (
            <Image src={value} alt="" fill unoptimized sizes="92px" className="object-cover" />
          ) : (
            <RiImageLine aria-hidden className="size-6" />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <TextInput
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="/images/example.png"
            aria-label={`${label}: path`}
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={progress !== null || mode === "none"}
              className="key small"
            >
              <RiUploadCloud2Line aria-hidden className="size-4" />
              {progress !== null ? `Uploading ${progress}%` : "Upload"}
            </button>
            {mode === "none" && !error && (
              <span className="text-[14px] text-faint">Connect Vercel Blob to upload files</span>
            )}
            {error && (
              <span role="alert" className="text-[14px] text-bad">
                {error}
              </span>
            )}
          </div>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
        className="hidden"
        tabIndex={-1}
        onChange={(event) => onFile(event.target.files?.[0])}
      />
    </div>
  );
}
