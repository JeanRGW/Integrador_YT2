const API_BASE = import.meta.env.VITE_API_URL || "/api";
const IMAGES_BASE = import.meta.env.VITE_S3_IMAGES_URL || "http://localhost:9000/images";

export function getImageUrl(keyOrUrl?: string | null): string | null {
  if (!keyOrUrl) return null;
  if (/^https?:\/\//i.test(keyOrUrl)) return keyOrUrl;
  return `${IMAGES_BASE.replace(/\/$/, "")}/${keyOrUrl.replace(/^\//, "")}`;
}

export const getAvatarUrl = getImageUrl;

export function getStoredToken(): string | null {
  return localStorage.getItem("vp_token");
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem("vp_token", token);
  } else {
    localStorage.removeItem("vp_token");
  }
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  photoUrl?: string | null;
}

export interface VideoOwner {
  id: string;
  name: string;
  photoUrl?: string | null;
}

export interface Video {
  id: string;
  userId: string;
  title: string;
  description: string;
  visibility: "public" | "link-only" | "hidden";
  likeCount: number;
  dislikeCount: number;
  date: string;
  videoLength: number;
  video: string;
  thumbnail?: string | null;
  owner?: VideoOwner;
  uploaderName?: string;
  uploaderPhotoUrl?: string | null;
}

export interface SearchVideosResponse {
  videos: Video[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface PendingUpload {
  id: string;
  key: string;
  filename: string | null;
  title: string | null;
  status: "initiated" | "uploaded" | "processing" | "done" | "failed";
  createdAt: string;
}

export interface Comment {
  id: string;
  videoId: string;
  userId: string;
  text: string;
  date: string;
  user?: VideoOwner;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.msg || data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth & Users
  signUp(body: { name: string; email: string; password: string }) {
    return request<User>("/users", { method: "POST", body: JSON.stringify(body) });
  },
  signIn(body: { email: string; password: string }) {
    return request<{ user: User; token: string }>("/users/signin", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  getMe() {
    return request<User>("/users/me");
  },
  updateMe(body: { name?: string; email?: string; password?: string; oldPassword?: string }) {
    return request<User>("/users/me", { method: "PUT", body: JSON.stringify(body) });
  },
  uploadPhoto(file: File) {
    const form = new FormData();
    form.append("photo", file);
    return request<User>("/users/me/photo", { method: "POST", body: form });
  },
  removePhoto() {
    return request<{ message: string }>("/users/me/photo", { method: "DELETE" });
  },

  // Videos
  searchVideos(params: {
    q?: string;
    sortBy?: "date" | "likes" | "length" | "title";
    sortOrder?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return request<SearchVideosResponse>(`/videos${query ? `?${query}` : ""}`);
  },
  getVideo(id: string) {
    return request<Video>(`/videos/${id}`);
  },
  getStreamUrl(id: string) {
    return request<{ url: string }>(`/videos/${id}/stream`);
  },
  getUserVideos(userId: string, page = 1, pageSize = 20) {
    return request<Video[]>(`/videos/user/${userId}?page=${page}&pageSize=${pageSize}`);
  },
  updateVideo(
    id: string,
    body: { title?: string; description?: string; visibility?: "public" | "link-only" | "hidden" },
  ) {
    return request<Video>(`/videos/${id}`, { method: "PUT", body: JSON.stringify(body) });
  },
  deleteVideo(id: string) {
    return request<{ message: string }>(`/videos/${id}`, { method: "DELETE" });
  },
  uploadVideoThumbnail(id: string, file: File) {
    const form = new FormData();
    form.append("thumbnail", file);
    return request<Video>(`/videos/${id}/thumbnail`, { method: "POST", body: form });
  },

  // Upload workflow
  initiateUpload(body: {
    title: string;
    description: string;
    visibility: "public" | "link-only" | "hidden";
    filename: string;
    contentType: string;
  }) {
    return request<{
      id: number;
      key: string;
      upload: { url: string; fields: Record<string, string> };
    }>("/videos/initiate", { method: "POST", body: JSON.stringify(body) });
  },
  uploadPendingThumbnail(pendingId: number, file: File) {
    const form = new FormData();
    form.append("thumbnail", file);
    return request<{ thumbnail: string }>(`/videos/pending/${pendingId}/thumbnail`, {
      method: "POST",
      body: form,
    });
  },
  uploadToS3(
    presigned: { url: string; fields: Record<string, string> },
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      Object.entries(presigned.fields).forEach(([k, v]) => form.append(k, v));
      if (!presigned.fields["Content-Type"] && file.type) {
        form.append("Content-Type", file.type);
      }
      form.append("file", file);

      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      });
      xhr.addEventListener("load", () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`Storage upload failed (${xhr.status})`));
      });
      xhr.addEventListener("error", () => reject(new Error("Network error during upload")));
      xhr.open("POST", presigned.url);
      xhr.send(form);
    });
  },
  completeUpload(key: string) {
    return request<{ message: string; key: string }>("/videos/complete", {
      method: "POST",
      body: JSON.stringify({ key }),
    });
  },
  getPendingUploads() {
    return request<PendingUpload[]>("/videos/pending");
  },

  // Likes
  toggleLike(videoId: string, type: "like" | "dislike") {
    return request<{ action: string; type: string }>(`/likes/${videoId}`, {
      method: "POST",
      body: JSON.stringify({ type }),
    });
  },
  getLikeStatus(videoId: string) {
    return request<{ hasLiked: boolean; type: "like" | "dislike" | null }>(
      `/likes/${videoId}/status`,
    );
  },
  getLikeCounts(videoId: string) {
    return request<{ likes: number; dislikes: number }>(`/likes/${videoId}/counts`);
  },

  // Comments
  getComments(videoId: string, page = 1, pageSize = 20) {
    return request<Comment[]>(`/comments/${videoId}?page=${page}&pageSize=${pageSize}`);
  },
  createComment(videoId: string, text: string) {
    return request<Comment>(`/comments/${videoId}`, {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  },
  deleteComment(commentId: string) {
    return request<{ message: string }>(`/comments/comment/${commentId}`, {
      method: "DELETE",
    });
  },
};

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
