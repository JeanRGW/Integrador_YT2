import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  ImagePlus,
  X,
} from "lucide-react";
import { api, type PendingUpload } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const STATUS_STYLES: Record<PendingUpload["status"], string> = {
  initiated: "border-zinc-700 bg-zinc-800 text-zinc-300",
  uploaded: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  processing: "border-white/30 bg-white/10 text-white",
  done: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  failed: "border-red-500/30 bg-red-500/10 text-red-300",
};

export function UploadPage() {
  const { user, loading: authLoading } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [thumbPreview, setThumbPreview] = useState<string | null>(null);
  const thumbInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "link-only" | "hidden">("public");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [jobs, setJobs] = useState<PendingUpload[]>([]);

  const loadJobs = async () => {
    try {
      const list = await api.getPendingUploads();
      setJobs(list);
    } catch {
      // ignore transient errors
    }
  };

  useEffect(() => {
    if (!user) return;
    void loadJobs();
    const timer = setInterval(() => void loadJobs(), 5000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    return () => {
      if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    };
  }, [thumbPreview]);

  if (!authLoading && !user) return <Navigate to="/auth" replace />;

  const handleThumbSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(selected);
    setThumbPreview(URL.createObjectURL(selected));
  };

  const clearThumb = () => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(null);
    setThumbPreview(null);
    if (thumbInputRef.current) thumbInputRef.current.value = "";
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setUploading(true);
    setError(null);
    setSuccess(null);
    setProgress(5);

    try {
      setStage("Preparing upload...");
      const init = await api.initiateUpload({
        title: title.trim() || file.name,
        description: description.trim() || "No description",
        visibility,
        filename: file.name,
        contentType: file.type || "video/mp4",
      });

      if (thumbFile && init.id) {
        setStage("Uploading thumbnail...");
        setProgress(12);
        await api.uploadPendingThumbnail(init.id, thumbFile);
      }

      setStage("Uploading video...");
      await api.uploadToS3(init.upload, file, (pct) => {
        setProgress(Math.max(15, Math.min(92, pct)));
      });

      setStage("Finalizing upload...");
      setProgress(96);
      await api.completeUpload(init.key);

      setProgress(100);
      setStage(null);
      setSuccess("Upload complete! Your video is being processed and will appear shortly.");
      setFile(null);
      clearThumb();
      setTitle("");
      setDescription("");
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setStage(null);
    } finally {
      setUploading(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">Upload Video</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Share a video publicly, via direct link, or keep it private in your library.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        <form
          onSubmit={handleUpload}
          className="lg:col-span-3 space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6"
        >
          <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950/60 p-6 text-center transition hover:border-zinc-400 cursor-pointer">
            <UploadCloud className="h-8 w-8 text-white mb-2" />
            <span className="text-sm font-medium text-zinc-200">
              {file ? file.name : "Choose a video file"}
            </span>
            <span className="mt-1 text-xs text-zinc-500">
              {file
                ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · ${file.type || "video"}`
                : "MP4, WebM, MOV, MKV up to 2 GB"}
            </span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ""));
              }}
            />
          </label>

          {/* Optional Custom Thumbnail */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-400">
                Thumbnail <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              {thumbFile && (
                <button
                  type="button"
                  onClick={clearThumb}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            {thumbPreview ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                <img
                  src={thumbPreview}
                  alt="Thumbnail preview"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 py-3.5 px-4 text-xs text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200 cursor-pointer">
                <ImagePlus className="h-4 w-4" />
                <span>Upload custom thumbnail — or leave empty to auto-generate</span>
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleThumbSelect}
                />
              </label>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Video title"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Description</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your video..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as typeof visibility)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
            >
              <option value="public">Public — listed in search</option>
              <option value="link-only">Link-only — accessible by direct URL</option>
              <option value="hidden">Hidden — visible only to you</option>
            </select>
          </div>

          {uploading && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                  {stage}
                </span>
                <span className="font-mono">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-white transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className="w-full rounded-lg bg-white py-2.5 text-sm font-medium text-[#050505] transition hover:bg-zinc-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {uploading ? "Uploading..." : "Publish Video"}
          </button>
        </form>

        <section className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-zinc-100">Recent Uploads</h2>
            <button
              onClick={() => void loadJobs()}
              className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {jobs.length === 0 ? (
            <p className="text-xs text-zinc-500">No recent uploads yet.</p>
          ) : (
            <div className="space-y-2.5">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-200 truncate">
                      {job.title || job.filename || "Untitled"}
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${
                        STATUS_STYLES[job.status]
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {new Date(job.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
