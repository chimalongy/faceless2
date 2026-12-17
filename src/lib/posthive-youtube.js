const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function extractYoutubeVideoId(url) {
  if (!url) return null;

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname === "youtu.be") {
      const shortId = parsedUrl.pathname.split("/").filter(Boolean)[0];
      return YOUTUBE_VIDEO_ID_PATTERN.test(shortId) ? shortId : null;
    }

    if (parsedUrl.hostname === "www.youtube.com" || parsedUrl.hostname === "youtube.com" || parsedUrl.hostname === "m.youtube.com") {
      const pathParts = parsedUrl.pathname.split("/").filter(Boolean);
      const pathVideoId = ["shorts", "embed", "live"].includes(pathParts[0]) ? pathParts[1] : null;
      const videoId = parsedUrl.searchParams.get("v") || pathVideoId;
      return videoId && YOUTUBE_VIDEO_ID_PATTERN.test(videoId) ? videoId : null;
    }
  } catch {
    return null;
  }

  return null;
}

export function normalizePosthiveYoutubeResult(platformResponse, { scheduled = false } = {}) {
  const outerResult = platformResponse?.results?.youtube || platformResponse?.youtube || platformResponse || {};
  const youtubeResult = outerResult?.results?.youtube || outerResult;
  const candidateUrl = youtubeResult.youtubeUrl || youtubeResult.url || outerResult.youtubeUrl || null;
  const extractedVideoId = extractYoutubeVideoId(candidateUrl);
  const candidateVideoId =
    youtubeResult.youtubeVideoId ||
    youtubeResult.videoId ||
    outerResult.youtubeVideoId ||
    outerResult.videoId;
  const youtubeVideoId = candidateVideoId && YOUTUBE_VIDEO_ID_PATTERN.test(candidateVideoId)
    ? candidateVideoId
    : extractedVideoId;
  const youtubeUrl = extractedVideoId ? candidateUrl : null;
  const isPosthiveQueuedSchedule =
    (outerResult.scheduled || platformResponse?.scheduled) &&
    !youtubeResult.anaellaPostId &&
    !youtubeResult.scheduledOnYouTube;
  const anaellaPostId = isPosthiveQueuedSchedule
    ? null
    : youtubeResult.anaellaPostId || youtubeResult.postId || outerResult.anaellaPostId || null;

  let status = String(youtubeResult.status || outerResult.status || "").toLowerCase();
  if (["posted", "published", "live"].includes(status)) {
    status = youtubeVideoId || youtubeUrl ? "published" : "publishing";
  } else if (status === "scheduled" || youtubeResult.scheduledOnYouTube || scheduled || isPosthiveQueuedSchedule) {
    status = "scheduled";
  } else if (status === "failed") {
    status = "failed";
  } else if (["publishing", "processing", "queued", "pending"].includes(status)) {
    status = "publishing";
  } else {
    status = youtubeVideoId || youtubeUrl ? "published" : "publishing";
  }

  return {
    anaellaPostId,
    status,
    videoId: youtubeVideoId || null,
    url: youtubeUrl || (youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : null),
  };
}
