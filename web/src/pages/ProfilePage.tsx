import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { Camera, Trash2, User as UserIcon, Check, X, KeyRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api, getAvatarUrl, type Video } from "../lib/api";
import { VideoCard } from "../components/VideoCard";

export function ProfilePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Avatar upload preview modal state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Avatar removal confirmation modal state
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);

  // Change password modal state
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    api
      .getUserVideos(user.id)
      .then(setVideos)
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Close open modal on Escape
  useEffect(() => {
    if (!pendingFile && !confirmRemove && !passwordModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (pendingFile && !uploadingPhoto) cancelPendingPhoto();
      if (confirmRemove && !removingPhoto) setConfirmRemove(false);
      if (passwordModalOpen && !savingPassword) closePasswordModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingFile, confirmRemove, passwordModalOpen, uploadingPhoto, removingPhoto, savingPassword]);

  if (!authLoading && !user) return <Navigate to="/auth" replace />;
  if (!user) return null;

  const avatar = getAvatarUrl(user.photoUrl);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api.updateMe({ name });
      await refreshUser();
      setMessage("Profile updated.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setConfirmRemove(false);
    setMessage(null);
  };

  const cancelPendingPhoto = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleConfirmUpload = async () => {
    if (!pendingFile) return;
    setUploadingPhoto(true);
    setMessage(null);
    try {
      await api.uploadPhoto(pendingFile);
      await refreshUser();
      cancelPendingPhoto();
      setMessage("Profile photo updated.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleConfirmRemove = async () => {
    setRemovingPhoto(true);
    setMessage(null);
    try {
      await api.removePhoto();
      await refreshUser();
      setConfirmRemove(false);
      setMessage("Profile photo removed.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to remove photo");
    } finally {
      setRemovingPhoto(false);
    }
  };

  const closePasswordModal = () => {
    setPasswordModalOpen(false);
    setOldPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordError(null);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await api.updateMe({ oldPassword, password: newPassword });
      closePasswordModal();
      setMessage("Password updated.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            {avatar ? (
              <img
                src={avatar}
                alt={user.name}
                className="h-16 w-16 rounded-full object-cover border border-zinc-700"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700">
                <UserIcon className="h-7 w-7" />
              </div>
            )}
            <label
              title="Choose new avatar"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#050505] shadow cursor-pointer hover:bg-zinc-200"
            >
              <Camera className="h-3.5 w-3.5" />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoSelect}
              />
            </label>
          </div>

          <div>
            <h1 className="text-xl font-semibold text-zinc-100">{user.name}</h1>
            <p className="text-sm text-zinc-400">{user.email}</p>
            <div className="mt-1.5 flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                <KeyRound className="h-3 w-3" /> Change password
              </button>
              {avatar && (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" /> Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="flex items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-40 cursor-pointer"
          >
            Save
          </button>
        </form>
      </section>

      {message && <p className="text-sm text-zinc-200">{message}</p>}

      <section>
        <h2 className="text-lg font-semibold text-zinc-100 mb-4">My Videos ({videos.length})</h2>
        {videos.length === 0 ? (
          <p className="text-sm text-zinc-500">You haven't published any videos yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <VideoCard key={v.id} video={v} />
            ))}
          </div>
        )}
      </section>

      {/* Avatar Upload Preview Modal */}
      {pendingFile && previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            if (!uploadingPhoto) cancelPendingPhoto();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-avatar-title"
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0c0c0d] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="upload-avatar-title" className="text-base font-semibold text-zinc-100">
                Preview profile photo
              </h2>
              <button
                type="button"
                onClick={cancelPendingPhoto}
                disabled={uploadingPhoto}
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 py-2">
              <img
                src={previewUrl}
                alt="New avatar preview"
                className="h-28 w-28 rounded-full object-cover border-2 border-zinc-700 shadow-lg"
              />
              <div className="text-center max-w-full">
                <p className="text-xs font-medium text-zinc-200 truncate">{pendingFile.name}</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {(pendingFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={cancelPendingPhoto}
                disabled={uploadingPhoto}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={uploadingPhoto}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-medium text-[#050505] transition hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                {uploadingPhoto ? "Uploading..." : "Confirm photo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Avatar Remove Confirmation Modal */}
      {confirmRemove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            if (!removingPhoto) setConfirmRemove(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-avatar-title"
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0c0c0d] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="remove-avatar-title" className="text-base font-semibold text-zinc-100">
                Remove profile photo?
              </h2>
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                disabled={removingPhoto}
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              {avatar && (
                <img
                  src={avatar}
                  alt={user.name}
                  className="h-14 w-14 rounded-full object-cover border border-zinc-700 opacity-60 shrink-0"
                />
              )}
              <p className="text-sm text-zinc-400">
                Your current profile photo will be permanently deleted.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                disabled={removingPhoto}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                disabled={removingPhoto}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-4 py-2 text-xs font-medium text-white transition hover:bg-red-400 cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {removingPhoto ? "Removing..." : "Confirm remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passwordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => {
            if (!savingPassword) closePasswordModal();
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-password-title"
            onSubmit={handleChangePassword}
            className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0c0c0d] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="change-password-title" className="text-base font-semibold text-zinc-100">
                Change password
              </h2>
              <button
                type="button"
                onClick={closePasswordModal}
                disabled={savingPassword}
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Current password
                </label>
                <input
                  type="password"
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  New password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Confirm new password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            {passwordError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                {passwordError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={closePasswordModal}
                disabled={savingPassword}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-medium text-[#050505] transition hover:bg-zinc-200 cursor-pointer disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                {savingPassword ? "Updating..." : "Update password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
