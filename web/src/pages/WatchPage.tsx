import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  ThumbsUp,
  ThumbsDown,
  Share2,
  Trash2,
  ArrowLeft,
  Send,
  Check,
  Lock,
  Link2,
  Pencil,
  X,
  ImagePlus,
} from "lucide-react";
import { api, formatDuration, getAvatarUrl, getImageUrl, type Comment, type Video } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [video, setVideo] = useState<Video | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [likeCounts, setLikeCounts] = useState({ likes: 0, dislikes: 0 });
  const [likeStatus, setLikeStatus] = useState<"like" | "dislike" | null>(null);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit video modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editVisibility, setEditVisibility] = useState<"public" | "link-only" | "hidden">("public");
  const [editThumbFile, setEditThumbFile] = useState<File | null>(null);
  const [editThumbPreview, setEditThumbPreview] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete video confirmation modal state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingVideo, setDeletingVideo] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      api.getVideo(id),
      api.getStreamUrl(id),
      api.getComments(id),
      api.getLikeCounts(id),
      user ? api.getLikeStatus(id).catch(() => ({ hasLiked: false, type: null })) : Promise.resolve(null),
    ])
      .then(([v, stream, comms, counts, status]) => {
        if (!active) return;
        setVideo(v);
        setStreamUrl(stream.url);
        setComments(comms);
        setLikeCounts(counts);
        setLikeStatus(status?.type ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load video");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, user]);

  useEffect(() => {
    return () => {
      if (editThumbPreview) URL.revokeObjectURL(editThumbPreview);
    };
  }, [editThumbPreview]);

  useEffect(() => {
    if (!editOpen && !deleteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (editOpen && !savingEdit) closeEditModal();
      if (deleteOpen && !deletingVideo) setDeleteOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editOpen, deleteOpen, savingEdit, deletingVideo]);

  const openEditModal = () => {
    if (!video) return;
    setEditTitle(video.title);
    setEditDescription(video.description);
    setEditVisibility(video.visibility);
    setEditThumbFile(null);
    if (editThumbPreview) URL.revokeObjectURL(editThumbPreview);
    setEditThumbPreview(null);
    setEditError(null);
    setEditOpen(true);
  };

  const closeEditModal = () => {
    setEditOpen(false);
    setEditThumbFile(null);
    if (editThumbPreview) URL.revokeObjectURL(editThumbPreview);
    setEditThumbPreview(null);
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !video) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      let updated = await api.updateVideo(id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        visibility: editVisibility,
      });

      if (editThumbFile) {
        updated = await api.uploadVideoThumbnail(id, editThumbFile);
      }

      setVideo((prev) => (prev ? { ...prev, ...updated } : updated));
      closeEditModal();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update video");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleLike = async (type: "like" | "dislike") => {
    if (!id) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    try {
      await api.toggleLike(id, type);
      const [counts, status] = await Promise.all([api.getLikeCounts(id), api.getLikeStatus(id)]);
      setLikeCounts(counts);
      setLikeStatus(status.type);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update reaction");
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const created = await api.createComment(id, commentText.trim());
      setComments((prev) => [created, ...prev]);
      setCommentText("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to post comment");
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete comment");
    }
  };

  const handleConfirmDeleteVideo = async () => {
    if (!id) return;
    setDeletingVideo(true);
    try {
      await api.deleteVideo(id);
      navigate("/");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete video");
      setDeletingVideo(false);
    }
  };

  const handleShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-zinc-900" />
      </main>
    );
  }

  if (error || !video) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 text-center">
        <p className="text-red-400">{error || "Video not found"}</p>
        <Link to="/" className="mt-4 inline-flex items-center gap-1.5 text-sm text-white hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Explore
        </Link>
      </main>
    );
  }

  const canManage = user && (user.id === video.userId || user.role === "admin");
  const ownerName = video.owner?.name ?? "Creator";
  const ownerAvatar = getAvatarUrl(video.owner?.photoUrl);
  const currentThumb = getImageUrl(video.thumbnail);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-zinc-100"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl">
        {streamUrl ? (
          <video
            src={streamUrl}
            poster={currentThumb ?? undefined}
            controls
            playsInline
            className="aspect-video w-full bg-black"
          />
        ) : (
          <div className="flex aspect-video items-center justify-center text-zinc-500">
            Video unavailable
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-4 border-b border-zinc-800/80 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold text-zinc-100 sm:text-2xl">{video.title}</h1>
            {video.visibility !== "public" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-xs text-zinc-300">
                {video.visibility === "hidden" ? <Lock className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                {video.visibility}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center gap-3 text-sm text-zinc-400">
            {ownerAvatar ? (
              <img src={ownerAvatar} alt={ownerName} className="h-7 w-7 rounded-full object-cover" />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-200 uppercase">
                {ownerName.slice(0, 1)}
              </div>
            )}
            <span className="font-medium text-zinc-200">{ownerName}</span>
            <span>·</span>
            <span>{video.date}</span>
            <span>·</span>
            <span className="font-mono text-xs">{formatDuration(video.videoLength)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
            <button
              onClick={() => handleToggleLike("like")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm transition cursor-pointer ${
                likeStatus === "like"
                  ? "bg-white text-[#050505]"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <ThumbsUp className="h-4 w-4" />
              {likeCounts.likes}
            </button>
            <div className="w-px bg-zinc-800" />
            <button
              onClick={() => handleToggleLike("dislike")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm transition cursor-pointer ${
                likeStatus === "dislike"
                  ? "bg-red-500/20 text-red-300"
                  : "text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              <ThumbsDown className="h-4 w-4" />
              {likeCounts.dislikes}
            </button>
          </div>

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 transition hover:bg-zinc-800 cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
            {copied ? "Copied" : "Share"}
          </button>

          {canManage && (
            <>
              <button
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 transition hover:bg-zinc-800 cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
                Edit
              </button>

              <button
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-sm text-red-300 transition hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {video.description && (
        <div className="mt-5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 text-sm text-zinc-300 whitespace-pre-wrap">
          {video.description}
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-medium text-zinc-100 mb-4">
          Comments <span className="text-sm font-normal text-zinc-500">({comments.length})</span>
        </h2>

        {user ? (
          <form onSubmit={handleComment} className="mb-6 flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submittingComment || !commentText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-medium text-[#050505] transition hover:bg-zinc-200 disabled:opacity-40 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Post
            </button>
          </form>
        ) : (
          <p className="mb-6 text-sm text-zinc-400">
            <Link to="/auth" className="text-white hover:underline">
              Sign in
            </Link>{" "}
            to join the discussion.
          </p>
        )}

        <div className="space-y-3">
          {comments.map((c) => {
            const cAvatar = getAvatarUrl(c.user?.photoUrl);
            const cAuthor = c.user?.name ?? "User";
            const canDelete = user && (user.id === c.userId || user.role === "admin");

            return (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800/70 bg-zinc-900/30 p-3.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {cAvatar ? (
                    <img src={cAvatar} alt={cAuthor} className="h-7 w-7 rounded-full object-cover mt-0.5" />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-300 uppercase mt-0.5">
                      {cAuthor.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span className="font-medium text-zinc-200">{cAuthor}</span>
                      <span>·</span>
                      <span>{new Date(c.date).toLocaleDateString()}</span>
                    </div>
                    <p className="mt-1 text-sm text-zinc-200 break-words">{c.text}</p>
                  </div>
                </div>

                {canDelete && (
                  <button
                    onClick={() => handleDeleteComment(c.id)}
                    title="Delete comment"
                    className="rounded p-1.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          {comments.length === 0 && <p className="text-sm text-zinc-500">No comments yet.</p>}
        </div>
      </section>

      {/* Edit Video Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            if (!savingEdit) closeEditModal();
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-video-title"
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0c0c0d] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-video-title" className="text-base font-semibold text-zinc-100">
                Edit video
              </h2>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Thumbnail</label>
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center">
                {editThumbPreview || currentThumb ? (
                  <img
                    src={editThumbPreview || currentThumb!}
                    alt="Thumbnail preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-zinc-500">No thumbnail set</span>
                )}
                <label className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#050505]/85 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:bg-zinc-900 cursor-pointer">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {editThumbFile ? "Change image" : "Replace thumbnail"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (editThumbPreview) URL.revokeObjectURL(editThumbPreview);
                      setEditThumbFile(f);
                      setEditThumbPreview(URL.createObjectURL(f));
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Description</label>
              <textarea
                required
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Visibility</label>
              <select
                value={editVisibility}
                onChange={(e) => setEditVisibility(e.target.value as typeof editVisibility)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
              >
                <option value="public">Public — listed in search</option>
                <option value="link-only">Link-only — accessible by direct URL</option>
                <option value="hidden">Hidden — visible only to you</option>
              </select>
            </div>

            {editError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                {editError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-medium text-[#050505] transition hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                {savingEdit ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Video Confirmation Modal */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            if (!deletingVideo) setDeleteOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-video-title"
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0c0c0d] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="delete-video-title" className="text-base font-semibold text-zinc-100">
                Delete video?
              </h2>
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                disabled={deletingVideo}
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-zinc-400">
              "{video.title}" and its thumbnail will be permanently deleted.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                disabled={deletingVideo}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteVideo}
                disabled={deletingVideo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-400 cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingVideo ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
