"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAdminPortfolioPdfUploadUrl,
  getAdminPortfolioPdfs,
  registerAdminPortfolioPdf,
  setActiveAdminPortfolioPdf,
} from "@/components/api/portfolio-pdfs";
import { getApiErrorMessage } from "@/components/api/client";
import type { PortfolioPdf } from "@/interfaces/PortfolioPdf";

const MAX_PDF_SIZE = 50 * 1024 * 1024;

function uploadFileToBlob(
  url: string,
  file: File,
  onProgress: (percentage: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", "application/pdf");
    xhr.timeout = 10 * 60 * 1000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error("Blob upload failed (" + xhr.status + ")."));
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading the PDF to Blob."));
    xhr.ontimeout = () => reject(new Error("PDF upload timed out. Please try again."));
    xhr.onabort = () => reject(new Error("PDF upload was cancelled."));
    xhr.send(file);
  });
}

export default function PortfolioPdfManager() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<PortfolioPdf[]>([]);
  const [activePdfId, setActivePdfId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadFiles = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");

    try {
      const payload = await getAdminPortfolioPdfs();
      setFiles(payload.files);
      setActivePdfId(payload.activePdfId);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Could not load the PDF archive."));
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) {
      setError("Please choose a valid PDF file.");
      return;
    }

    if (file.size <= 0 || file.size > MAX_PDF_SIZE) {
      setError("PDF files must be 50 MB or smaller.");
      return;
    }

    setUploading(true);
    setProgress(0);
    setError("");
    setMessage("");

    try {
      const id = crypto.randomUUID();
      const { presignedUrl, validUntil } = await createAdminPortfolioPdfUploadUrl(id, file.name);

      if (!presignedUrl || Date.now() >= validUntil) {
        throw new Error("The secure upload link is invalid or has expired. Please try again.");
      }

      await uploadFileToBlob(presignedUrl, file, setProgress);
      await registerAdminPortfolioPdf(id, file.name);
      await loadFiles(false);
      setMessage("PDF uploaded successfully. It is saved in the archive and has not replaced the active version.");
    } catch (uploadError) {
      setError(getApiErrorMessage(uploadError, "Could not upload this PDF."));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  async function activatePdf(id: string) {
    setActivatingId(id);
    setError("");
    setMessage("");

    try {
      await setActiveAdminPortfolioPdf(id);
      setActivePdfId(id);
      setMessage("The selected PDF is now live on the public Portfolio page.");
    } catch (activationError) {
      setError(getApiErrorMessage(activationError, "Could not activate this PDF."));
    } finally {
      setActivatingId(null);
    }
  }

  return (
    <section className="admin-artist-section admin-artist-section--add" aria-labelledby="portfolio-pdf-heading">
      <div className="admin-artist-section-heading">
        <div>
          <p className="admin-card-kicker">PORTFOLIO / PDF ARCHIVE</p>
          <h2 id="portfolio-pdf-heading">Portfolio PDF</h2>
        </div>
        <span>PDF only · max 50 MB</span>
      </div>

      <p className="admin-artist-empty">
        Upload new versions at any time. Previous files are kept in the archive; choose which one visitors should see.
      </p>

      <label className="admin-svg-upload">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => void handleUpload(event)}
          disabled={uploading}
        />
        <strong>{uploading ? "Uploading PDF…" : "Upload a new PDF"}</strong>
        <span>{uploading ? progress + "% uploaded" : "The current public version will not change automatically"}</span>
      </label>

      {uploading && (
        <progress value={progress} max={100} aria-label="PDF upload progress" style={{ width: "100%", marginTop: 12 }} />
      )}

      {loading ? (
        <p className="admin-artist-empty" role="status">Loading PDF archive…</p>
      ) : files.length ? (
        <div className="admin-platform-list" aria-label="Uploaded PDF versions">
          {files.map((file) => {
            const active = file.id === activePdfId;
            return (
              <div className="admin-platform-row" key={file.id} style={{ gridTemplateColumns: "minmax(0, 1fr) auto auto" }}>
                <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  <strong style={{ overflowWrap: "anywhere" }}>{file.name}</strong>
                  <span>{new Date(file.uploadedAt).toLocaleString()}</span>
                </div>
                <span>{active ? "LIVE" : "ARCHIVE"}</span>
                <button
                  type="button"
                  onClick={() => void activatePdf(file.id)}
                  disabled={active || uploading || activatingId !== null}
                  aria-label={active ? file.name + " is the active PDF" : "Set " + file.name + " as the active PDF"}
                >
                  {active ? "Currently live" : activatingId === file.id ? "Updating…" : "Use this PDF"}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="admin-artist-empty">No PDF has been uploaded yet.</p>
      )}

      {error && <p className="admin-server-error" role="alert">{error}</p>}
      {message && <p className="admin-artist-success" role="status">{message}</p>}
    </section>
  );
}
