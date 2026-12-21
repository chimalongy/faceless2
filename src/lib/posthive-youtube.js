const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function firstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null);
}

function normalizeYoutubeLanguage(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") {
    throw new TypeError(`YouTube ${fieldName} must be a BCP-47 language code.`);
  }
  try {
    return Intl.getCanonicalLocales(value.trim())[0];
  } catch {
    throw new TypeError(`YouTube ${fieldName} must be a valid BCP-47 language code.`);
  }
}

export function normalizePosthiveYoutubeMetadata(body = {}, defaults = {}) {
  const metadata = {};
  const categoryId = firstDefined(body.categoryId, body.category_id, defaults.categoryId, defaults.category_id);

  if (categoryId !== undefined && categoryId !== null && String(categoryId).trim()) {
    const normalizedCategoryId = String(categoryId).trim();
    if (!/^[1-9]\d*$/.test(normalizedCategoryId)) {
      throw new TypeError("YouTube category ID must be a positive integer.");
    }
    metadata.category_id = normalizedCategoryId;
  }

  const booleanParameters = [
    ["madeForKids", "made_for_kids", defaults.madeForKids ?? defaults.made_for_kids],
    ["aiGenerated", "ai_generated", defaults.aiGenerated ?? defaults.ai_generated],
  ];

  for (const [camelCase, snakeCase, defaultValue] of booleanParameters) {
    const value = firstDefined(body[camelCase], body[snakeCase], defaultValue);
    if (value !== undefined && typeof value !== "boolean") {
      throw new TypeError(`YouTube ${snakeCase} must be a boolean.`);
    }
    if (value !== undefined) metadata[snakeCase] = value;
  }

  const videoLanguage = normalizeYoutubeLanguage(
    firstDefined(body.youtube_video_language, body.youtubeVideoLanguage, body.video_language, defaults.videoLanguage),
    "video language"
  );
  const audioLanguage = normalizeYoutubeLanguage(
    firstDefined(body.youtube_audio_language, body.youtubeAudioLanguage, body.audio_language, defaults.audioLanguage),
    "audio language"
  );
  if (videoLanguage) metadata.youtube_video_language = videoLanguage;
  if (audioLanguage) metadata.youtube_audio_language = audioLanguage;

  const notifySubscribers = firstDefined(
    body.youtube_notify_subscribers,
    body.youtubeNotifySubscribers,
    body.notify_subscribers,
    body.notifySubscribers,
    defaults.notifySubscribers
  );
  if (notifySubscribers !== undefined && typeof notifySubscribers !== "boolean") {
    throw new TypeError("YouTube notify_subscribers must be a boolean.");
  }
  if (notifySubscribers !== undefined) metadata.youtube_notify_subscribers = notifySubscribers;

  const recordingDate = firstDefined(
    body.youtube_recording_date,
    body.youtubeRecordingDate,
    body.recording_date,
    body.recordingDate
  );
  if (recordingDate !== undefined && recordingDate !== "") {
    if (typeof recordingDate !== "string" || Number.isNaN(new Date(recordingDate).getTime())) {
      throw new TypeError("YouTube recording date must be a valid ISO-8601 date or datetime.");
    }
    metadata.youtube_recording_date = recordingDate;
  }

  const recordingLocation = firstDefined(
    body.youtube_recording_location,
    body.youtubeRecordingLocation,
    body.recording_location,
    body.recordingLocation,
    defaults.recordingLocation
  );
  if (typeof recordingLocation === "string" && recordingLocation.trim()) {
    metadata.youtube_recording_location = recordingLocation.trim();
  } else if (recordingLocation && typeof recordingLocation === "object" && !Array.isArray(recordingLocation)) {
    metadata.youtube_recording_location = recordingLocation;
  } else if (recordingLocation !== undefined && recordingLocation !== null && recordingLocation !== "") {
    throw new TypeError("YouTube recording location must be a description string or location object.");
  }

  return metadata;
}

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

export function getPosthiveScheduledPostId(publishedPlatforms) {
  const youtubeResult = publishedPlatforms?.youtube;
  return (
    youtubeResult?.results?.youtube?.postId ||
    youtubeResult?.results?.postId ||
    youtubeResult?.postId ||
    null
  );
}
