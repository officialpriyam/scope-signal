"use client";
import { useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { failure } from "./model";

const formats = {
  pdf: "application/pdf",
  txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
export function FileDownload({
  path,
  filename,
  label,
  children,
  className,
  title,
}: {
  path: string;
  filename: string;
  label?: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const [pending, set] = useState(false),
    [error, warn] = useState("");
  async function save() {
    if (pending) return;
    set(true);
    warn("");
    try {
      const response = await fetch("/api" + path, {
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        headers: { "X-Scope": "1" },
      });
      if (!response.ok) throw await failure(response);
      const ext = filename.split(".").pop() as keyof typeof formats;
      const mime = response.headers.get("content-type")?.split(";")[0].trim();
      if (!formats[ext] || mime !== formats[ext])
        throw Error("The server returned an unexpected file type.");
      const file = await response.blob();
      if (!file.size) throw Error("The file is empty. Please retry.");
      const href = URL.createObjectURL(file);
      const link = document.createElement("a");
      try {
        link.href = href;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        // Give the browser time to hand the file to its download manager.
        window.setTimeout(() => URL.revokeObjectURL(href), 30000);
      }
    } catch (e) {
      warn(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "Download failed. Check your connection and retry.",
      );
    } finally {
      set(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className={className}
        title={title}
        aria-label={label}
        disabled={pending}
        aria-busy={pending}
        onClick={save}
      >
        {pending ? (
          <LoaderCircle className="spin" aria-label="Preparing file" />
        ) : (
          children
        )}
      </button>
      {error && (
        <div role="alert">
          {error}
          <button type="button" onClick={() => warn("")}>
            Dismiss
          </button>
        </div>
      )}
    </>
  );
}
