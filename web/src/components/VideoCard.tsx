import { Link } from "react-router-dom";
import { Play, ThumbsUp, Lock, Link2 } from "lucide-react";
import { formatDuration, getAvatarUrl, getImageUrl, type Video } from "../lib/api";

export function VideoCard({ video }: { video: Video }) {
  const authorName = video.owner?.name ?? video.uploaderName ?? "Creator";
  const avatar = getAvatarUrl(video.owner?.photoUrl ?? video.uploaderPhotoUrl);
  const thumb = getImageUrl(video.thumbnail);

  return (
    <Link
      to={`/watch/${video.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-900/40 transition hover:border-zinc-700 hover:bg-zinc-900/80"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-800/60 flex items-center justify-center">
        {thumb && (
          <img
            src={thumb}
            alt={video.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}

        <div
          className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-[#050505]/75 border border-zinc-700/80 text-zinc-200 transition group-hover:scale-110 group-hover:bg-white group-hover:border-white group-hover:text-[#050505] ${
            thumb ? "opacity-0 group-hover:opacity-100" : "opacity-100"
          }`}
        >
          <Play className="h-5 w-5 fill-current ml-0.5" />
        </div>

        <span className="absolute bottom-2 right-2 z-10 rounded bg-zinc-950/85 px-1.5 py-0.5 text-xs font-mono font-medium text-zinc-200">
          {formatDuration(video.videoLength)}
        </span>

        {video.visibility !== "public" && (
          <span className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded bg-zinc-950/85 px-2 py-0.5 text-xs font-medium text-zinc-300 border border-zinc-800">
            {video.visibility === "hidden" ? (
              <>
                <Lock className="h-3 w-3" /> Private
              </>
            ) : (
              <>
                <Link2 className="h-3 w-3" /> Unlisted
              </>
            )}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 gap-3">
        <div>
          <h3 className="font-medium text-zinc-100 line-clamp-2 group-hover:text-white transition">
            {video.title}
          </h3>
          {video.description && (
            <p className="mt-1 text-xs text-zinc-400 line-clamp-2">{video.description}</p>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-400 pt-1 border-t border-zinc-800/60">
          <div className="flex items-center gap-2 min-w-0">
            {avatar ? (
              <img src={avatar} alt={authorName} className="h-5 w-5 rounded-full object-cover" />
            ) : (
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-semibold text-zinc-300 uppercase">
                {authorName.slice(0, 1)}
              </div>
            )}
            <span className="truncate">{authorName}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1">
              <ThumbsUp className="h-3.5 w-3.5" />
              {video.likeCount}
            </span>
            <span>{video.date}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
