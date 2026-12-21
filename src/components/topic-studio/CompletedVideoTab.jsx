"use client";

import {
  Film,
  Play,
  Pause,
  Upload,
  Sparkles,
  Trash2,
  Download,
  CheckCircle2,
  Youtube,
  Clock,
  Layers,
  Volume2,
  Settings,
  Share2,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Check,
  Copy,
  Link2,
  AlertCircle,
  AlertTriangle,
  X,
  Send,
  Key,
  Info,
  Calendar,
  FileText,
  Save,
  RotateCcw,
  Zap,
  Tag,
  Lock,
  Smartphone,
  Globe,
  Sliders
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";

export default function CompletedVideoTab({
  topicTitle,
  topicSlug,
  channelSlug,
  channelName,
  postershiveApi,
  channelTags = "",
  youtubeUploadDefaults = {},
  scriptContent,
  storyDescription,
  setStoryDescription,
  scenesJson,
  sceneVideos,
  sceneImages,
  sceneAudios,
  thumbnailImage,
  completedMasterVideo,
  setCompletedMasterVideo,
  handleUploadMasterVideo,
  handleDeleteMasterVideo,
  handleRenderMasterVideo,
  handleMergeMasterVideoModal,
  isRenderingMaster,
  isMergingMasterModal = false,
  renderProgress,
  youtubeVideoId: initialYoutubeVideoId,
  youtubeUrl: initialYoutubeUrl,
  youtubePublishedAt: initialYoutubePublishedAt,
  youtubeAnaellaPostId: initialYoutubeAnaellaPostId,
  youtubeStatus: initialYoutubeStatus,
  tiktokPublishId: initialTiktokPublishId,
  tiktokPublishedAt: initialTiktokPublishedAt,
  publishedPlatforms: initialPublishedPlatforms,
  onYoutubePublished,
  onPlatformsPublished,
  isShort = false,
  showShortsTitleOverlay = false,
  setShowShortsTitleOverlay,
  shortsOverlayText = "",
  setShortsOverlayText,
}) {
  const overlayDialogRef = useRef(null);
  const [overlayDraft, setOverlayDraft] = useState("");
  function openOverlayEditor() {
    setOverlayDraft(shortsOverlayText);
    overlayDialogRef.current?.showModal();
  }
  function toggleOverlay(checked) {
    if (checked) openOverlayEditor();
    else setShowShortsTitleOverlay(false);
  }
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(82); // ~1:22 in seconds default
  const [isMuted, setIsMuted] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedYoutubeUrl, setCopiedYoutubeUrl] = useState(false);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [publishNotice, setPublishNotice] = useState("");
  const [mounted, setMounted] = useState(false);
  const videoRef = useRef(null);

  // Story Description editor states
  const [descText, setDescText] = useState(storyDescription || "");
  const [isSavingDesc, setIsSavingDesc] = useState(false);
  const [isGeneratingStoryDescription, setIsGeneratingStoryDescription] = useState(false);

  // Multi-platform publishing states
  const [youtubeVideoId, setYoutubeVideoId] = useState(initialYoutubeVideoId || null);
  const [youtubeUrl, setYoutubeUrl] = useState(initialYoutubeUrl || null);
  const [youtubePublishedAt, setYoutubePublishedAt] = useState(initialYoutubePublishedAt || null);
  const [youtubeAnaellaPostId, setYoutubeAnaellaPostId] = useState(initialYoutubeAnaellaPostId || null);
  const [youtubeStatus, setYoutubeStatus] = useState(initialYoutubeStatus || null);
  const [tiktokPublishId, setTiktokPublishId] = useState(initialTiktokPublishId || null);
  const [tiktokPublishedAt, setTiktokPublishedAt] = useState(initialTiktokPublishedAt || null);
  const [publishedPlatforms, setPublishedPlatforms] = useState(initialPublishedPlatforms || {});
  const isYoutubePublished = Boolean(
    (youtubeVideoId || youtubeUrl) && (!youtubeStatus || youtubeStatus === "published")
  );

  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isLoadingPlatforms, setIsLoadingPlatforms] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishSuccess, setPublishSuccess] = useState("");
  const [publishResults, setPublishResults] = useState(null);

  // Modal configuration states
  const [customTitle, setCustomTitle] = useState(topicTitle || "");
  const [customDescription, setCustomDescription] = useState(storyDescription || "");
  const [selectedPlatforms, setSelectedPlatforms] = useState(["youtube"]);
  const [availablePlatforms, setAvailablePlatforms] = useState(["youtube", "tiktok"]);
  const [postTags, setPostTags] = useState(channelTags || "");
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState("");
  const [youtubePrivacy, setYoutubePrivacy] = useState(youtubeUploadDefaults.privacyStatus || "public");
  const [youtubeUploadPrivate, setYoutubeUploadPrivate] = useState(true);
  const [youtubeCategoryId, setYoutubeCategoryId] = useState(
    youtubeUploadDefaults.categoryId ? String(youtubeUploadDefaults.categoryId) : ""
  );
  const [youtubeMadeForKids, setYoutubeMadeForKids] = useState(
    typeof youtubeUploadDefaults.madeForKids === "boolean" ? String(youtubeUploadDefaults.madeForKids) : ""
  );
  const [youtubeAiGenerated, setYoutubeAiGenerated] = useState(
    typeof youtubeUploadDefaults.aiGenerated === "boolean" ? String(youtubeUploadDefaults.aiGenerated) : ""
  );
  const [youtubeVideoLanguage, setYoutubeVideoLanguage] = useState(youtubeUploadDefaults.videoLanguage || "");
  const [youtubeAudioLanguage, setYoutubeAudioLanguage] = useState(youtubeUploadDefaults.audioLanguage || "");
  const [youtubeNotifySubscribers, setYoutubeNotifySubscribers] = useState(
    typeof youtubeUploadDefaults.notifySubscribers === "boolean" ? youtubeUploadDefaults.notifySubscribers : true
  );
  const [youtubeRecordingDate, setYoutubeRecordingDate] = useState("");
  const recordingLocationDefault = youtubeUploadDefaults.recordingLocation;
  const [youtubeRecordingLocation, setYoutubeRecordingLocation] = useState(
    typeof recordingLocationDefault === "string"
      ? recordingLocationDefault
      : recordingLocationDefault?.locationDescription || recordingLocationDefault?.description || ""
  );
  const [youtubeRecordingLatitude, setYoutubeRecordingLatitude] = useState(
    recordingLocationDefault?.location?.latitude ?? recordingLocationDefault?.latitude ?? ""
  );
  const [youtubeRecordingLongitude, setYoutubeRecordingLongitude] = useState(
    recordingLocationDefault?.location?.longitude ?? recordingLocationDefault?.longitude ?? ""
  );
  const [youtubeRecordingAltitude, setYoutubeRecordingAltitude] = useState(
    recordingLocationDefault?.location?.altitude ?? recordingLocationDefault?.altitude ?? ""
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (initialYoutubeVideoId) setYoutubeVideoId(initialYoutubeVideoId);
    if (initialYoutubeUrl) setYoutubeUrl(initialYoutubeUrl);
    if (initialYoutubePublishedAt) setYoutubePublishedAt(initialYoutubePublishedAt);
    setYoutubeAnaellaPostId(initialYoutubeAnaellaPostId || null);
    setYoutubeStatus(initialYoutubeStatus || null);
    if (initialTiktokPublishId) setTiktokPublishId(initialTiktokPublishId);
    if (initialTiktokPublishedAt) setTiktokPublishedAt(initialTiktokPublishedAt);
    if (initialPublishedPlatforms) setPublishedPlatforms(initialPublishedPlatforms);
  }, [initialYoutubeVideoId, initialYoutubeUrl, initialYoutubePublishedAt, initialYoutubeAnaellaPostId, initialYoutubeStatus, initialTiktokPublishId, initialTiktokPublishedAt, initialPublishedPlatforms]);

  useEffect(() => {
    if (topicTitle && !customTitle) {
      setCustomTitle(topicTitle);
    }
  }, [topicTitle]);

  useEffect(() => {
    if (storyDescription !== undefined) {
      setDescText(storyDescription || "");
      setCustomDescription(storyDescription || "");
    }
  }, [storyDescription]);

  useEffect(() => {
    if (channelTags && !postTags) {
      setPostTags(channelTags);
    }
  }, [channelTags]);

  function handleCopyVideoUrl() {
    if (!completedMasterVideo?.url || completedMasterVideo.url === "generated") return;
    navigator.clipboard.writeText(completedMasterVideo.url);
    setCopiedUrl(true);
    setPublishNotice("Master video URL copied to clipboard!");
    setTimeout(() => {
      setCopiedUrl(false);
      setPublishNotice("");
    }, 3500);
  }

  function handleCopyYoutubeLink() {
    if (!youtubeUrl) return;
    navigator.clipboard.writeText(youtubeUrl);
    setCopiedYoutubeUrl(true);
    toast.success("YouTube URL copied to clipboard!");
    setTimeout(() => {
      setCopiedYoutubeUrl(false);
    }, 3000);
  }

  function handleCopyStoryDescription() {
    if (!descText.trim()) return;
    navigator.clipboard.writeText(descText);
    setCopiedDesc(true);
    toast.success("Story description copied to clipboard!");
    setTimeout(() => {
      setCopiedDesc(false);
    }, 3000);
  }

  async function handleSaveStoryDescription() {
    setIsSavingDesc(true);
    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyDescription: descText }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save story description");
      }

      if (setStoryDescription) {
        setStoryDescription(descText);
      }
      setCustomDescription(descText);
      toast.success("Story description saved successfully!");
    } catch (err) {
      console.error("Save story description error:", err);
      toast.error(err.message || "Failed to save story description.");
    } finally {
      setIsSavingDesc(false);
    }
  }

  async function handleGenerateStoryDescription() {
    setIsGeneratingStoryDescription(true);
    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-story-description`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to generate story description");
      }

      const generated = data.storyDescription || "";
      setDescText(generated);
      setCustomDescription(generated);
      if (setStoryDescription) {
        setStoryDescription(generated);
      }
      toast.success("Story description generated with AI!");
    } catch (err) {
      console.error("Generate story description error:", err);
      toast.error(err.message || "Failed to generate story description.");
    } finally {
      setIsGeneratingStoryDescription(false);
    }
  }

  let parsedScenes = [];
  try {
    parsedScenes = JSON.parse(scenesJson || "[]");
  } catch {
    parsedScenes = [];
  }

  const totalScenes = parsedScenes.length;
  const renderedVideoCount = parsedScenes.filter((s) => {
    const sNum = s.scene_number;
    const v = sceneVideos?.[sNum] || sceneVideos?.[String(sNum)] || sceneVideos?.[Number(sNum)];
    return !!v?.url;
  }).length;
  const allScenesRendered = totalScenes > 0 && renderedVideoCount === totalScenes;

  const hasMaster = !!completedMasterVideo?.url && completedMasterVideo.url !== "generated";
  const hasThumbnail = !!thumbnailImage && thumbnailImage !== "generated";
  const hasPostershiveKey = !!postershiveApi && postershiveApi.trim().length > 0;

  function togglePlay() {
    if (!hasMaster) return;
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => { });
      }
    }
  }

  function getDefaultScheduledDate() {
    const d = new Date();
    d.setMinutes(d.getMinutes() + 120);
    d.setSeconds(0, 0);
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
  }

  function getMinScheduledDate() {
    const d = new Date();
    d.setMinutes(d.getMinutes() + 5);
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
  }

  async function openPublishModal() {
    setPublishError("");
    setPublishSuccess("");
    setPublishResults(null);
    if (!customTitle) setCustomTitle(topicTitle || "");
    const effectiveDesc = descText || storyDescription || "";
    setCustomDescription(effectiveDesc);
    if (!postTags && channelTags) {
      setPostTags(channelTags);
    }
    if (!scheduledDateTime) {
      setScheduledDateTime(getDefaultScheduledDate());
    }
    setPublishModalOpen(true);

    setIsLoadingPlatforms(true);
    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/publish-youtube`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.platforms) && data.platforms.length > 0) {
          setAvailablePlatforms(data.platforms);
          setSelectedPlatforms((prev) => {
            const filtered = prev.filter((p) => data.platforms.includes(p));
            return filtered.length > 0 ? filtered : [data.platforms[0]];
          });
        }
        if (data.channelTags && !postTags) {
          setPostTags(data.channelTags);
        }
      }
    } catch (err) {
      console.warn("Error checking platform availability:", err);
    } finally {
      setIsLoadingPlatforms(false);
    }
  }

  function togglePlatform(platform) {
    setSelectedPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) {
          toast.error("Please select at least one platform.");
          return prev;
        }
        return prev.filter((p) => p !== platform);
      } else {
        return [...prev, platform];
      }
    });
  }

  async function handleExecutePublish(e) {
    if (e) e.preventDefault();
    setPublishError("");
    setPublishSuccess("");
    setPublishResults(null);

    if (!hasPostershiveKey) {
      setPublishError("PostersHive API Key is missing. Please configure it in your Channel Profile settings.");
      return;
    }

    if (!hasMaster) {
      setPublishError("No compiled master video found. Please render or upload a master video first.");
      return;
    }

    if (selectedPlatforms.length === 0) {
      setPublishError("Please select at least one platform to publish to.");
      return;
    }

    const postingToYouTube = selectedPlatforms.includes("youtube");
    if (postingToYouTube && !isShort && !hasThumbnail) {
      setPublishError("A custom thumbnail is required for YouTube upload. Please generate or upload a thumbnail in the Thumbnail tab.");
      return;
    }

    if (isScheduled && !scheduledDateTime) {
      setPublishError("Please choose a scheduled date and time.");
      return;
    }

    if (isScheduled) {
      const scheduledTime = new Date(scheduledDateTime).getTime();
      if (scheduledTime <= Date.now() + 5 * 60 * 1000) {
        setPublishError("Scheduled time must be at least 5 minutes in the future.");
        return;
      }
    }

    setIsPublishing(true);

    try {
      const endpoint = `/api/channels/${channelSlug}/topics/${topicSlug}/publish-youtube`;
      let finalTitle = (customTitle.trim() || topicTitle).trim();
      if (isShort && !finalTitle.toLowerCase().includes("#shorts")) {
        const suffix = " #Shorts";
        finalTitle = `${finalTitle.slice(0, 100 - suffix.length).trimEnd()}${suffix}`;
      } else {
        finalTitle = finalTitle.slice(0, 100);
      }

      const scheduledIso = isScheduled && scheduledDateTime ? new Date(scheduledDateTime).toISOString() : null;

      const payload = {
        platforms: selectedPlatforms,
        title: finalTitle,
        description: customDescription.trim() || descText || storyDescription || scriptContent || topicTitle,
        tags: postTags.trim(),
        scheduledAt: scheduledIso,
        privacyStatus: isScheduled && youtubeUploadPrivate ? "private" : youtubePrivacy,
        youtubeUploadPrivate: isScheduled ? youtubeUploadPrivate : (youtubePrivacy === "private"),
        ...(youtubeCategoryId.trim() ? { categoryId: youtubeCategoryId.trim() } : {}),
        ...(youtubeMadeForKids !== "" ? { madeForKids: youtubeMadeForKids === "true" } : {}),
        ...(youtubeAiGenerated !== "" ? { aiGenerated: youtubeAiGenerated === "true" } : {}),
        ...(youtubeVideoLanguage.trim() ? { youtubeVideoLanguage: youtubeVideoLanguage.trim() } : {}),
        ...(youtubeAudioLanguage.trim() ? { youtubeAudioLanguage: youtubeAudioLanguage.trim() } : {}),
        youtubeNotifySubscribers,
        ...(youtubeRecordingDate ? { youtubeRecordingDate } : {}),
        ...(youtubeRecordingLocation.trim() || youtubeRecordingLatitude !== "" || youtubeRecordingLongitude !== "" || youtubeRecordingAltitude !== ""
          ? {
              youtubeRecordingLocation: {
                locationDescription: youtubeRecordingLocation.trim(),
                location: {
                  ...(youtubeRecordingLatitude !== "" ? { latitude: youtubeRecordingLatitude } : {}),
                  ...(youtubeRecordingLongitude !== "" ? { longitude: youtubeRecordingLongitude } : {}),
                  ...(youtubeRecordingAltitude !== "" ? { altitude: youtubeRecordingAltitude } : {}),
                },
              },
            }
          : {}),
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || data.error || data.success === false) {
        const msg = data.error || data.message || "Failed to publish video via PostersHive.";
        setPublishError(msg);
        toast.error(msg);
        return;
      }

      setPublishResults(data);
      const publishedDate = new Date().toISOString();
      const youtubeResult = data.results?.youtube?.results?.youtube || data.results?.youtube || {};
      const ytId = data.youtubeVideoId || youtubeResult.youtubeVideoId || youtubeResult.videoId || null;
      const ytLink = data.youtubeUrl || youtubeResult.youtubeUrl || youtubeResult.url || (
        ytId ? `https://www.youtube.com/watch?v=${ytId}` : null
      );
      const ytAnaellaId =
        data.youtubeAnaellaPostId ||
        youtubeResult.anaellaPostId ||
        (youtubeResult.scheduledOnYouTube ? youtubeResult.postId : null) ||
        null;
      const ytStatus = data.youtubeStatus || (
        isScheduled ? "scheduled" : ytId || ytLink ? "published" : "publishing"
      );

      if (ytId) {
        setYoutubeVideoId(ytId);
      }
      if (ytLink) {
        setYoutubeUrl(ytLink);
      }
      if ((ytId || ytLink) && ytStatus === "published") {
        setYoutubePublishedAt(publishedDate);
      }
      if (selectedPlatforms.includes("youtube")) {
        setYoutubeAnaellaPostId(ytAnaellaId);
        setYoutubeStatus(ytStatus);
      }

      let ttId = null;
      if (data.tiktok && data.tiktok.publishId) {
        ttId = data.tiktok.publishId;
        setTiktokPublishId(ttId);
        setTiktokPublishedAt(publishedDate);
      }

      const updatedPublishedPlatforms = {
        ...(publishedPlatforms || {}),
        ...(data.results || {}),
      };
      setPublishedPlatforms(updatedPublishedPlatforms);

      const platformsLabel = selectedPlatforms.map((p) => p.toUpperCase()).join(" & ");
      const successMsg = isScheduled
        ? `Scheduled successfully on ${platformsLabel} for ${new Date(scheduledIso).toLocaleString()}!`
        : selectedPlatforms.includes("youtube") && !ytId && !ytLink
        ? "YouTube upload submitted to PostHive and is processing."
        : `Successfully published to ${platformsLabel}!`;

      setPublishSuccess(successMsg);
      toast.success(successMsg);

      if (onPlatformsPublished) {
        onPlatformsPublished({
          youtubeVideoId: ytId || youtubeVideoId,
          youtubeUrl: ytLink || youtubeUrl,
          youtubePublishedAt: ytStatus === "published" && (ytId || ytLink)
            ? publishedDate
            : youtubePublishedAt,
          youtubeAnaellaPostId: selectedPlatforms.includes("youtube")
            ? ytAnaellaId
            : youtubeAnaellaPostId,
          youtubeStatus: selectedPlatforms.includes("youtube") ? ytStatus : youtubeStatus,
          tiktokPublishId: ttId || tiktokPublishId,
          tiktokPublishedAt: ttId ? publishedDate : tiktokPublishedAt,
          publishedPlatforms: updatedPublishedPlatforms,
        });
      }

      if (onYoutubePublished && (ytId || ytLink || selectedPlatforms.includes("youtube"))) {
        onYoutubePublished({
          youtubeVideoId: ytId || youtubeVideoId,
          youtubeUrl: ytLink || youtubeUrl,
          youtubePublishedAt: ytStatus === "published" && (ytId || ytLink)
            ? publishedDate
            : youtubePublishedAt,
          youtubeAnaellaPostId: ytAnaellaId,
          youtubeStatus: ytStatus,
        });
      }

      setTimeout(() => {
        setPublishModalOpen(false);
      }, 2500);
    } catch (err) {
      console.error("Publish error:", err);
      const msg = err.message || "An unexpected network error occurred while publishing.";
      setPublishError(msg);
      toast.error(msg);
    } finally {
      setIsPublishing(false);
    }
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return (
    <div className="space-y-6 animate-slide-in">
      <dialog ref={overlayDialogRef} aria-labelledby="overlay-text-heading"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-line bg-paper-card p-6 text-ink shadow-xl backdrop:bg-black/60">
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!overlayDraft.trim()) return;
          setShortsOverlayText(overlayDraft.trim());
          setShowShortsTitleOverlay(true);
          overlayDialogRef.current.close();
        }} className="space-y-4">
          <h3 id="overlay-text-heading" className="text-lg font-semibold">Overlay Text on Short</h3>
          <p className="text-sm text-ink-muted">Enter the text to display at the top throughout this Short. It will be added when you merge the video again.</p>
          <label htmlFor="short-overlay-text" className="block text-sm font-medium">Your overlay text</label>
          <textarea id="short-overlay-text" autoFocus required maxLength={120} rows={4}
            value={overlayDraft} onChange={(e) => setOverlayDraft(e.target.value)}
            placeholder="Enter your text here"
            className="w-full border border-line bg-paper p-3 text-ink rounded-sm" />
          <p className="text-xs text-ink-muted">{overlayDraft.length}/120 characters</p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => overlayDialogRef.current.close()} className="px-4 py-2 border border-line">Cancel</button>
            <button type="submit" disabled={!overlayDraft.trim()} className="px-4 py-2 bg-signal text-white disabled:opacity-50">Save text</button>
          </div>
        </form>
      </dialog>
      {/* Top Banner Card */}
      <div className="p-4 sm:p-6 border border-line bg-paper-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
          <div>
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <Film size={16} className="text-signal" /> Completed Master Video
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              {!allScenesRendered && totalScenes > 0 ? (
                <span className="text-amber-700 font-mono">
                  ⚠️ {renderedVideoCount} of {totalScenes} scene frames rendered. All scene frames must be rendered to enable merging.
                </span>
              ) : (
                "Final compiled 1080p master video ready for preview, download, and distribution."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Merge with Modal Button */}
            <button
              type="button"
              disabled={isRenderingMaster || isMergingMasterModal || !allScenesRendered}
              onClick={() => handleMergeMasterVideoModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs shadow-purple-900/20 transition-all cursor-pointer"
              title={
                totalScenes === 0
                  ? "No scenes defined"
                  : !allScenesRendered
                  ? `Render all scene frames first (${renderedVideoCount}/${totalScenes} rendered)`
                  : "Merge all scene frames into master video using Modal merger"
              }
            >
              {isMergingMasterModal ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Merging with Modal...</span>
                </>
              ) : (
                <>
                  <Zap size={13} className="text-yellow-300" />
                  <span>Merge with Modal {totalScenes > 0 ? `(${renderedVideoCount}/${totalScenes})` : ""}</span>
                </>
              )}
            </button>

            {/* Render / Merge Trigger.dev Button */}
            <button
              type="button"
              disabled={isRenderingMaster || isMergingMasterModal || !allScenesRendered}
              onClick={() => handleRenderMasterVideo()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-signal hover:bg-signal-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs shadow-signal/20 transition-all cursor-pointer"
              title={
                totalScenes === 0
                  ? "No scenes defined"
                  : !allScenesRendered
                  ? `Render all scene frames first (${renderedVideoCount}/${totalScenes} rendered)`
                  : "Merge all scene frames into master video via Trigger.dev"
              }
            >
              {isRenderingMaster ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Merging ({renderProgress}%)...</span>
                </>
              ) : (
                <>
                  <Sparkles size={13} />
                  <span>Merge Scene Frames {totalScenes > 0 ? `(${renderedVideoCount}/${totalScenes})` : ""}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <p className="text-xs text-ink-muted">Captions are included when rendering scenes. Change them in Scene Frames, then re-render before merging.</p>

        {isShort && (
          <div className="flex items-center justify-between p-2.5 px-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 text-xs rounded-xs">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="shorts-title-overlay-toggle"
                checked={showShortsTitleOverlay}
                onChange={(e) => toggleOverlay(e.target.checked)}
                className="w-4 h-4 text-signal rounded-xs border-line focus:ring-signal cursor-pointer"
              />
              <label htmlFor="shorts-title-overlay-toggle" className="cursor-pointer font-semibold text-ink flex items-center gap-1.5 select-none">
                <Sliders size={13} className="text-signal" />
                <span>Overlay Text on Short</span>
              </label>
            </div>
            <span className="text-[11px] text-ink-muted hidden sm:inline">
              Applies on the next merge. Merge again to add or remove your text.
            </span>
          </div>
        )}

        {isShort && (showShortsTitleOverlay || shortsOverlayText) && (
          <div className="flex items-center justify-between gap-3 text-sm">
            <p className="text-ink-muted break-words">{shortsOverlayText || "Enter your overlay text before merging."}</p>
            <button type="button" onClick={openOverlayEditor} className="shrink-0 font-semibold text-signal">Edit text</button>
          </div>
        )}
        {/* Status Notification */}
        {publishNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between animate-fade-in">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 size={14} className="text-emerald-600" />
              {publishNotice}
            </span>
            <span className="font-mono text-[10px] uppercase font-bold text-emerald-700">Ready</span>
          </div>
        )}
      </div>

      {/* Main Grid: Cinema Player + Export Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Cinema Video Player + Story Description Section */}
        <div className="lg:col-span-2 space-y-6">
          {/* Cinema Player Card */}
          <div className="border border-line bg-slate-950 rounded-none overflow-hidden relative shadow-lg group">
            {/* Aspect Cinema Container (16:9 for longform, 9:16 for Shorts) */}
            <div className={`${isShort ? "aspect-[9/16] max-w-sm mx-auto my-2 border border-white/10" : "aspect-video w-full"} relative flex items-center justify-center bg-radial from-slate-900 to-black overflow-hidden`}>
              {hasMaster ? (
                <video
                  ref={videoRef}
                  src={completedMasterVideo.url}
                  className="w-full h-full object-contain"
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                  onEnded={() => setIsPlaying(false)}
                />
              ) : (
                /* No Master Compiled State */
                <div className="text-center p-8 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 text-white/40 flex items-center justify-center mx-auto">
                    <Film size={24} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">No Master Video Compiled</p>
                    <p className="text-xs text-white/50 max-w-sm mx-auto">
                      {!allScenesRendered && totalScenes > 0
                        ? `Render all scene frames first in the SceneFrames tab (${renderedVideoCount}/${totalScenes} rendered).`
                        : 'Click "Merge with Modal" or "Merge Scene Frames" above to automatically compile your scene frames into a master video.'}
                    </p>
                  </div>

                  {isShort && (
                    <div className="flex items-center justify-center gap-2 pt-1 pb-1">
                      <input
                        type="checkbox"
                        id="shorts-title-overlay-empty-toggle"
                        checked={showShortsTitleOverlay}
                        onChange={(e) => toggleOverlay(e.target.checked)}
                        className="w-3.5 h-3.5 text-signal rounded-xs border-white/30 focus:ring-signal cursor-pointer"
                      />
                      <label htmlFor="shorts-title-overlay-empty-toggle" className="cursor-pointer text-xs font-medium text-white/90 select-none flex items-center gap-1.5">
                        <Sliders size={12} className="text-signal" />
                        <span>Overlay Text on Short</span>
                      </label>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isRenderingMaster || isMergingMasterModal || !allScenesRendered}
                      onClick={handleMergeMasterVideoModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs shadow-purple-900/30 transition-all cursor-pointer"
                      title={
                        totalScenes === 0
                          ? "No scenes defined"
                          : !allScenesRendered
                          ? `Render all scene frames first (${renderedVideoCount}/${totalScenes} rendered)`
                          : "Merge all scene frames into master video using Modal"
                      }
                    >
                      {isMergingMasterModal ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          <span>Merging with Modal...</span>
                        </>
                      ) : (
                        <>
                          <Zap size={13} className="text-yellow-300" />
                          <span>Merge with Modal {totalScenes > 0 ? `(${renderedVideoCount}/${totalScenes})` : ""}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isRenderingMaster || isMergingMasterModal || !allScenesRendered}
                      onClick={handleRenderMasterVideo}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-signal hover:bg-signal-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs shadow-signal/30 transition-all cursor-pointer"
                      title={
                        totalScenes === 0
                          ? "No scenes defined"
                          : !allScenesRendered
                          ? `Render all scene frames first (${renderedVideoCount}/${totalScenes} rendered)`
                          : "Merge all scene frames into master video"
                      }
                    >
                      <Sparkles size={13} /> Merge Scene Frames {totalScenes > 0 ? `(${renderedVideoCount}/${totalScenes})` : ""}
                    </button>
                  </div>
                </div>
              )}

              {/* Big Center Play Overlay Button */}
              {hasMaster && (
                <button
                  type="button"
                  onClick={togglePlay}
                  className={`absolute z-20 w-14 h-14 rounded-full bg-signal/90 hover:bg-signal text-white flex items-center justify-center shadow-xl transition-transform cursor-pointer ${
                    isPlaying ? "opacity-0 group-hover:opacity-90" : "opacity-95 scale-100"
                  }`}
                  aria-label={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? <Pause size={22} /> : <Play size={22} className="ml-1" />}
                </button>
              )}
            </div>

            {/* Video Controls Bar */}
            <div className="p-3 bg-slate-900 border-t border-white/10 flex items-center justify-between gap-3 text-white text-xs font-mono">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!hasMaster}
                  onClick={togglePlay}
                  className="p-1.5 text-white/80 hover:text-white transition-colors cursor-pointer disabled:opacity-30"
                  title={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
              </div>

              {/* Progress Scrub Bar */}
              <div className="flex-1 mx-2">
                <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden cursor-pointer relative">
                  <div
                    className="h-full bg-signal transition-all"
                    style={{
                      width: duration ? `${(currentTime / duration) * 100}%` : "0%",
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsMuted(!isMuted)}
                  className="p-1.5 text-white/80 hover:text-white transition-colors cursor-pointer"
                  title={isMuted ? "Unmute" : "Mute"}
                >
                  <Volume2 size={15} className={isMuted ? "opacity-40" : "opacity-100"} />
                </button>
              </div>
            </div>
          </div>

          {/* Master Video Actions Row */}
          {hasMaster && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 border border-line bg-paper-card">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-mono text-ink font-semibold">
                  {completedMasterVideo.name || `${topicSlug}-master.mp4`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Share / Copy URL Button */}
                <button
                  type="button"
                  onClick={handleCopyVideoUrl}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold transition-all cursor-pointer ${
                    copiedUrl
                      ? "bg-emerald-50 border-emerald-400 text-emerald-700 font-bold"
                      : "border-line bg-white hover:bg-ink/5 text-ink"
                  }`}
                  title="Copy public master video URL to clipboard"
                >
                  {copiedUrl ? (
                    <>
                      <Check size={13} className="text-emerald-600" />
                      <span>URL Copied!</span>
                    </>
                  ) : (
                    <>
                      <Share2 size={13} className="text-signal" />
                      <span>Share URL</span>
                    </>
                  )}
                </button>

                <a
                  href={completedMasterVideo.url}
                  download={completedMasterVideo.name || `${topicSlug}-master.mp4`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-line bg-white hover:bg-ink/5 text-xs font-semibold text-ink transition-colors cursor-pointer"
                  title="Download compiled video"
                >
                  <Download size={13} />
                  <span>Download MP4</span>
                </a>

                <button
                  type="button"
                  onClick={handleDeleteMasterVideo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-line bg-white hover:bg-rose-50 hover:border-rose-300 text-ink-muted hover:text-rose-600 text-xs font-semibold transition-colors cursor-pointer"
                  title="Delete master video"
                >
                  <Trash2 size={13} />
                  <span>Delete Master</span>
                </button>
              </div>
            </div>
          )}

          {/* Story Description Section (Moved Below the Master Video Actions Row) */}
          <div className="p-5 sm:p-6 border border-line bg-paper-card space-y-4 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 bg-signal/10 text-signal">
                  <FileText size={16} />
                </span>
                <div>
                  <h4 className="text-xs sm:text-sm font-semibold text-ink flex items-center gap-2">
                    <span>Story & Video Description</span>
                    {descText && (
                      <span className="text-[10px] font-mono font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200 uppercase">
                        AI Generated
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    SEO-aware YouTube video description synthesized from the script.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Generate / Regenerate Button */}
                <button
                  type="button"
                  disabled={isGeneratingStoryDescription || isSavingDesc}
                  onClick={handleGenerateStoryDescription}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-signal hover:bg-signal-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs shadow-signal/20 transition-all cursor-pointer"
                  title="Generate high-converting YouTube story description from script with Trigger.dev AI task"
                >
                  {isGeneratingStoryDescription ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Generating Description...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} />
                      <span>{descText ? "Regenerate Description" : "Generate Description"}</span>
                    </>
                  )}
                </button>

                {/* Copy Button */}
                {descText && (
                  <button
                    type="button"
                    onClick={handleCopyStoryDescription}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 border text-xs font-semibold transition-all cursor-pointer ${
                      copiedDesc
                        ? "bg-emerald-50 border-emerald-400 text-emerald-700 font-bold"
                        : "border-line bg-white hover:bg-ink/5 text-ink"
                    }`}
                    title="Copy story description to clipboard"
                  >
                    {copiedDesc ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    <span>{copiedDesc ? "Copied!" : "Copy"}</span>
                  </button>
                )}

                {/* Save Button */}
                {descText && (
                  <button
                    type="button"
                    disabled={isSavingDesc || isGeneratingStoryDescription}
                    onClick={handleSaveStoryDescription}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-line bg-white hover:bg-ink/5 text-ink text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    title="Save story description changes to database"
                  >
                    {isSavingDesc ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    <span>{isSavingDesc ? "Saving..." : "Save"}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Description Textarea / Empty State */}
            <div className="space-y-2">
              <textarea
                rows={9}
                value={descText}
                onChange={(e) => setDescText(e.target.value)}
                placeholder="Click 'Generate Description' above to automatically craft an SEO-optimized YouTube video description with hooks, chapter breakdown, insights, discussion prompts, and hashtags from the video script..."
                className="w-full p-3.5 border border-line-dark bg-white text-xs text-ink leading-relaxed outline-none focus:border-signal font-sans resize-y"
              />

              <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted pt-0.5">
                <span>
                  {descText ? `${descText.length} characters • ~${descText.trim().split(/\s+/).filter(Boolean).length} words` : "No description generated yet"}
                </span>
                <span>Auto-synced with YouTube publishing desk</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Master Specifications & Publishing Desk */}
        <div className="space-y-6">
          {/* Share & Direct URL Card */}
          {hasMaster && (
            <div className="p-5 border border-line bg-paper-card space-y-3 animate-fade-in">
              <div className="flex items-center justify-between border-b border-line pb-2.5 text-xs font-semibold text-ink">
                <span className="flex items-center gap-1.5">
                  <Share2 size={14} className="text-signal" />
                  <span>Share Master Video</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-700 font-semibold uppercase bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                  Public URL
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 bg-white border border-line p-1">
                  <input
                    type="text"
                    readOnly
                    value={completedMasterVideo.url}
                    className="flex-1 bg-transparent px-2 py-1 text-[11px] font-mono text-ink outline-none select-all truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyVideoUrl}
                    className={`px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-all cursor-pointer ${
                      copiedUrl
                        ? "bg-emerald-600 text-white"
                        : "bg-signal hover:bg-signal-hover text-white"
                    }`}
                    title="Copy video link"
                  >
                    {copiedUrl ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedUrl ? "Copied" : "Copy URL"}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono pt-0.5">
                  <a
                    href={completedMasterVideo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-signal hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    <ExternalLink size={12} />
                    <span>Open in new tab</span>
                  </a>
                  <span className="text-ink-muted text-[10px]">Cloudflare R2 Direct</span>
                </div>
              </div>
            </div>
          )}

          {/* Socials Multi-Platform Publishing Widget */}
          <div className="p-5 border border-line bg-paper-card space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2 text-ink font-semibold text-xs">
                <Globe size={16} className="text-signal" />
                <span>Socials Distribution Desk</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono uppercase font-semibold border ${
                    isYoutubePublished || tiktokPublishId
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                      : "bg-slate-100 text-slate-600 border-slate-300"
                  }`}
                >
                  {youtubeStatus === "scheduled"
                    ? "YT Scheduled"
                    : youtubeStatus === "failed"
                    ? "YT Failed"
                    : youtubeStatus === "publishing"
                    ? "YT Processing"
                    : isYoutubePublished && tiktokPublishId
                    ? "Distributed"
                    : isYoutubePublished
                    ? "YT Live"
                    : youtubeStatus
                    ? "YT Processing"
                    : tiktokPublishId
                    ? "TT Live"
                    : "Draft"}
                </span>
              </div>
            </div>

            {/* PostersHive API Key Status Indicator */}
            <div className="p-3 bg-white border border-line text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted flex items-center gap-1 font-mono text-[11px]">
                  <Key size={12} className="text-signal" />
                  <span>PostersHive Integration:</span>
                </span>
                {hasPostershiveKey ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                    <CheckCircle2 size={11} className="text-emerald-600" /> Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 border border-amber-200">
                    <AlertTriangle size={11} className="text-amber-600" /> Missing Key
                  </span>
                )}
              </div>

              {!hasPostershiveKey && (
                <div className="pt-1">
                  <p className="text-[11px] text-amber-800 leading-tight">
                    API key not configured.{" "}
                    <Link
                      href={`/dashboard/channels/${channelSlug}/edit`}
                      className="text-signal hover:underline font-semibold"
                    >
                      Configure PostersHive API Key &rarr;
                    </Link>
                  </p>
                </div>
              )}
            </div>

            {youtubeStatus && youtubeStatus !== "published" && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-xs space-y-1">
                <p className="font-semibold text-amber-900">
                  {youtubeStatus === "scheduled"
                    ? "YouTube upload scheduled"
                    : youtubeStatus === "failed"
                    ? "Latest YouTube upload failed"
                    : "YouTube upload is processing"}
                </p>
                {youtubeAnaellaPostId && (
                  <p className="text-[10px] font-mono text-amber-800">
                    Anaella post: {youtubeAnaellaPostId}
                  </p>
                )}
              </div>
            )}

            {/* Live Published Status View: YouTube */}
            {(youtubeVideoId || youtubeUrl) && (
              <div className={`p-3 ${isYoutubePublished ? "bg-emerald-50/70 border-emerald-300" : "bg-sky-50 border-sky-300"} border space-y-2 text-xs animate-fade-in`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-900 flex items-center gap-1.5">
                    <Youtube size={14} className="text-red-600" />
                    <span>
                      {isYoutubePublished
                        ? "Live on YouTube"
                        : youtubeStatus === "failed"
                        ? "Previously published on YouTube"
                        : "YouTube video submitted"}
                    </span>
                  </span>
                  {youtubeVideoId && (
                    <span className="font-mono text-[10px] text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded">
                      ID: {youtubeVideoId}
                    </span>
                  )}
                </div>

                {isYoutubePublished && youtubePublishedAt && (
                  <p className="text-[10px] font-mono text-emerald-700 flex items-center gap-1">
                    <Calendar size={10} />
                    <span>Published: {new Date(youtubePublishedAt).toLocaleDateString()}</span>
                  </p>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <a
                    href={youtubeUrl || `https://www.youtube.com/watch?v=${youtubeVideoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-1.5 px-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Youtube size={13} />
                    <span>Watch Video</span>
                    <ExternalLink size={11} className="ml-0.5 opacity-80" />
                  </a>

                  <button
                    type="button"
                    onClick={handleCopyYoutubeLink}
                    className="p-1.5 border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 transition-colors cursor-pointer"
                    title="Copy YouTube URL"
                  >
                    {copiedYoutubeUrl ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  </button>
                </div>
              </div>
            )}

            {/* Live Published Status View: TikTok */}
            {tiktokPublishId && (
              <div className="p-3 bg-slate-900 border border-slate-700 text-white space-y-1.5 text-xs animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                    <span>Live on TikTok</span>
                  </span>
                  <span className="font-mono text-[10px] text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
                    ID: {tiktokPublishId}
                  </span>
                </div>
                {tiktokPublishedAt && (
                  <p className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                    <Calendar size={10} />
                    <span>Published: {new Date(tiktokPublishedAt).toLocaleDateString()}</span>
                  </p>
                )}
              </div>
            )}

            {/* Primary Action Button */}
            <button
              type="button"
              disabled={!hasMaster || isPublishing}
              onClick={openPublishModal}
              className={`w-full py-2.5 px-4 rounded-none font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                hasMaster
                  ?                                     youtubeVideoId || youtubeUrl || tiktokPublishId
                    ? "bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 shadow-xs"
                    : "bg-signal hover:bg-signal-hover text-white shadow-xs"
                  : "bg-ink/10 text-ink-muted cursor-not-allowed opacity-50"
              }`}
            >
              {isPublishing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Publishing via PostersHive...</span>
                </>
              ) : youtubeVideoId || youtubeUrl || tiktokPublishId ? (
                <>
                  <RotateCcw size={14} />
                  <span>Re-publish / Schedule on Socials</span>
                </>
              ) : (
                <>
                  <Send size={14} />
                  <span>Publish / Schedule on Socials</span>
                </>
              )}
            </button>
          </div>

          {/* Master Video Specs */}
          <div className="p-5 border border-line bg-paper-card space-y-3.5">
            <div className="flex items-center gap-2 border-b border-line pb-2.5 text-xs font-semibold text-ink">
              <Settings size={14} className="text-signal" />
              <span>Master Render Pipeline Specs</span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between py-1 border-b border-line/60">
                <span className="text-ink-muted">Resolution</span>
                <span className="font-semibold text-ink">3840 x 2160 (4K UHD)</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-line/60">
                <span className="text-ink-muted">Frame Rate</span>
                <span className="font-semibold text-ink">60.00 FPS</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-line/60">
                <span className="text-ink-muted">Codec</span>
                <span className="font-semibold text-ink">H.265 / HEVC • 45 Mbps</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-line/60">
                <span className="text-ink-muted">Audio Master</span>
                <span className="font-semibold text-ink">48 kHz • 24-bit Stereo</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-ink-muted">Color Space</span>
                <span className="font-semibold text-emerald-700">Rec.709 / Wide Gamut</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Platform Publish & Schedule Confirmation Modal */}
      {mounted && publishModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] w-screen h-screen bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-hidden animate-fade-in"
          style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", zIndex: 99999 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isPublishing) {
              setPublishModalOpen(false);
            }
          }}
        >
          <div className="relative w-full max-w-xl bg-paper border border-line p-5 sm:p-6 shadow-2xl space-y-4 animate-scale-in text-ink my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-signal/10 text-signal rounded">
                  <Share2 size={20} />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-display font-semibold text-ink">
                    Publish & Schedule Video
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Automated multi-platform distribution via PostersHive API
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isPublishing}
                onClick={() => setPublishModalOpen(false)}
                className="p-1 text-ink-muted hover:text-ink cursor-pointer disabled:opacity-30"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleExecutePublish} className="space-y-4 flex-1 flex flex-col min-h-0 overflow-y-auto pr-1">
              {/* Media Checks Strip */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-paper-card border border-line text-xs font-mono">
                <div className="space-y-1">
                  <span className="text-ink-muted block text-[10px] uppercase">Master Video</span>
                  {hasMaster ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Check size={12} /> 1080p / 4K MP4 Ready
                    </span>
                  ) : (
                    <span className="text-rose-600 font-semibold flex items-center gap-1">
                      <X size={12} /> Missing Video
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-ink-muted block text-[10px] uppercase">
                    {isShort ? "Thumbnail (Optional)" : "Custom Thumbnail"}
                  </span>
                  {hasThumbnail ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Check size={12} /> Cover Ready
                    </span>
                  ) : isShort ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Check size={12} /> Not Required for Shorts
                    </span>
                  ) : (
                    <span className="text-rose-600 font-semibold flex items-center gap-1">
                      <X size={12} /> Required for YouTube
                    </span>
                  )}
                </div>
              </div>

              {/* Step 1: Target Platforms Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-ink/90">
                    Target Platforms *
                  </label>
                  <span className="text-[10px] text-ink-muted">
                    {isLoadingPlatforms ? "Detecting connected platforms..." : "Select one or both"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* YouTube Option */}
                  <div
                    onClick={() => togglePlatform("youtube")}
                    className={`p-3 border cursor-pointer transition-all flex items-start gap-2.5 select-none ${
                      selectedPlatforms.includes("youtube")
                        ? "border-red-500 bg-red-50/50"
                        : "border-line bg-paper-card hover:border-line-dark"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedPlatforms.includes("youtube")}
                      onChange={() => {}} // Handled by container
                      className="mt-0.5 accent-red-600 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-xs text-ink">
                        <Youtube size={14} className="text-red-600 shrink-0" />
                        <span>YouTube</span>
                      </div>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        {isShort ? "YouTube Shorts" : "Longform Video"}
                      </p>
                    </div>
                  </div>

                  {/* TikTok Option */}
                  <div
                    onClick={() => togglePlatform("tiktok")}
                    className={`p-3 border cursor-pointer transition-all flex items-start gap-2.5 select-none ${
                      selectedPlatforms.includes("tiktok")
                        ? "border-slate-800 bg-slate-100"
                        : "border-line bg-paper-card hover:border-line-dark"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedPlatforms.includes("tiktok")}
                      onChange={() => {}} // Handled by container
                      className="mt-0.5 accent-slate-900 cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-xs text-ink">
                        <Smartphone size={14} className="text-slate-800 shrink-0" />
                        <span>TikTok</span>
                      </div>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Shorts & Vertical Video
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-ink/80 mb-1" htmlFor="post-title">
                  Video Title / Headline *
                </label>
                <input
                  id="post-title"
                  type="text"
                  required
                  maxLength={100}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Enter compelling video title (max 100 chars)"
                  className="w-full h-9 px-3 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                />
                <div className="flex justify-end mt-1">
                  <span className="text-[10px] font-mono text-ink-muted">
                    {customTitle.length}/100 characters
                  </span>
                </div>
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-ink/80" htmlFor="post-description">
                    Description & Caption
                  </label>
                  <span className="text-[10px] font-mono text-ink-muted">
                    {customDescription.length} chars
                  </span>
                </div>
                <textarea
                  id="post-description"
                  rows={4}
                  value={customDescription}
                  onChange={(e) => {
                    setCustomDescription(e.target.value);
                    setDescText(e.target.value);
                  }}
                  placeholder="Video description for YouTube and caption for TikTok..."
                  className="w-full p-2.5 border border-line-dark bg-white text-xs text-ink leading-relaxed outline-none focus:border-signal font-sans"
                />
              </div>

              {/* Channel & Post Tags (Crucial Feature) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-ink/80 flex items-center gap-1.5" htmlFor="post-tags">
                    <Tag size={12} className="text-signal" />
                    <span>Channel & Post Tags</span>
                  </label>
                  <span className="text-[10px] text-ink-muted">
                    Placed in YouTube tags & TikTok hashtags
                  </span>
                </div>
                <input
                  id="post-tags"
                  type="text"
                  value={postTags}
                  onChange={(e) => setPostTags(e.target.value)}
                  placeholder="e.g. faceless, storytime, facts, viral, automation"
                  className="w-full h-9 px-3 border border-line-dark bg-white text-xs text-ink font-mono outline-none focus:border-signal"
                />
                <p className="text-[10px] text-ink-muted">
                  Comma-separated keywords. Auto-populated from your channel tags.
                </p>
              </div>

              {selectedPlatforms.includes("youtube") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3.5 bg-paper-card border border-line">
                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-category-id">
                      YouTube category
                    </label>
                    <select
                      id="youtube-category-id"
                      value={youtubeCategoryId}
                      onChange={(e) => setYoutubeCategoryId(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    >
                      <option value="">Use channel default</option>
                      <option value="22">People &amp; Blogs (22)</option>
                      <option value="27">Education (27)</option>
                      <option value="28">Science &amp; Technology (28)</option>
                      <option value="24">Entertainment (24)</option>
                      <option value="26">Howto &amp; Style (26)</option>
                      <option value="20">Gaming (20)</option>
                      <option value="10">Music (10)</option>
                      <option value="25">News &amp; Politics (25)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-made-for-kids">
                      Made for kids
                    </label>
                    <select
                      id="youtube-made-for-kids"
                      value={youtubeMadeForKids}
                      onChange={(e) => setYoutubeMadeForKids(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    >
                      <option value="">Not specified</option>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-ai-generated">
                      Contains AI-generated media
                    </label>
                    <select
                      id="youtube-ai-generated"
                      value={youtubeAiGenerated}
                      onChange={(e) => setYoutubeAiGenerated(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    >
                      <option value="">Not specified</option>
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-video-language">
                      Video language
                    </label>
                    <input
                      id="youtube-video-language"
                      type="text"
                      value={youtubeVideoLanguage}
                      onChange={(e) => setYoutubeVideoLanguage(e.target.value)}
                      placeholder="en"
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-audio-language">
                      Audio language
                    </label>
                    <input
                      id="youtube-audio-language"
                      type="text"
                      value={youtubeAudioLanguage}
                      onChange={(e) => setYoutubeAudioLanguage(e.target.value)}
                      placeholder="en-US"
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-recording-date">
                      Recording date
                    </label>
                    <input
                      id="youtube-recording-date"
                      type="date"
                      value={youtubeRecordingDate}
                      onChange={(e) => setYoutubeRecordingDate(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-recording-location">
                      Recording location
                    </label>
                    <input
                      id="youtube-recording-location"
                      type="text"
                      value={youtubeRecordingLocation}
                      onChange={(e) => setYoutubeRecordingLocation(e.target.value)}
                      placeholder="City, venue, or place"
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-recording-latitude">
                      Latitude
                    </label>
                    <input
                      id="youtube-recording-latitude"
                      type="number"
                      min="-90"
                      max="90"
                      step="any"
                      value={youtubeRecordingLatitude}
                      onChange={(e) => setYoutubeRecordingLatitude(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-recording-longitude">
                      Longitude
                    </label>
                    <input
                      id="youtube-recording-longitude"
                      type="number"
                      min="-180"
                      max="180"
                      step="any"
                      value={youtubeRecordingLongitude}
                      onChange={(e) => setYoutubeRecordingLongitude(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink/80 mb-1" htmlFor="youtube-recording-altitude">
                      Altitude (meters)
                    </label>
                    <input
                      id="youtube-recording-altitude"
                      type="number"
                      step="any"
                      value={youtubeRecordingAltitude}
                      onChange={(e) => setYoutubeRecordingAltitude(e.target.value)}
                      className="w-full h-9 px-2 border border-line-dark bg-white text-xs text-ink outline-none focus:border-signal"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-ink sm:col-span-2 lg:col-span-3">
                    <input
                      type="checkbox"
                      checked={youtubeNotifySubscribers}
                      onChange={(e) => setYoutubeNotifySubscribers(e.target.checked)}
                      className="accent-signal"
                    />
                    Notify subscribers when this video is published
                  </label>
                </div>
              )}

              {/* Scheduling & YouTube Privacy Section */}
              <div className="p-3.5 bg-paper-card border border-line space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar size={15} className="text-signal" />
                    <span className="text-xs font-semibold text-ink">Schedule Publication</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isScheduled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsScheduled(checked);
                        if (checked && !scheduledDateTime) {
                          setScheduledDateTime(getDefaultScheduledDate());
                        }
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3.5 after:transition-all peer-checked:bg-signal"></div>
                  </label>
                </div>

                {isScheduled && (
                  <div className="pt-2 border-t border-line/60 space-y-3 animate-fade-in">
                    <div>
                      <label className="block text-[11px] font-semibold text-ink-muted mb-1">
                        Select Target Date & Time (Local Time) *
                      </label>
                      <input
                        type="datetime-local"
                        min={getMinScheduledDate()}
                        value={scheduledDateTime}
                        onChange={(e) => setScheduledDateTime(e.target.value)}
                        className="w-full h-9 px-3 border border-line-dark bg-white text-xs font-mono text-ink outline-none focus:border-signal"
                      />
                    </div>

                    {/* YouTube Specific Privacy Options */}
                    {selectedPlatforms.includes("youtube") && (
                      <div className="p-2.5 bg-white border border-line space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-ink text-[11px]">
                          <Lock size={12} className="text-amber-600" />
                          <span>YouTube Scheduled Privacy Setting</span>
                        </div>

                        <label className="flex items-start gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={youtubeUploadPrivate}
                            onChange={(e) => setYoutubeUploadPrivate(e.target.checked)}
                            className="mt-0.5 accent-signal cursor-pointer"
                          />
                          <div className="text-[11px] text-ink leading-tight">
                            <span className="font-semibold block">Upload to YouTube and leave as Private</span>
                            <span className="text-ink-muted text-[10px]">
                              Recommended. The video file is uploaded immediately and remains completely Private on YouTube.
                            </span>
                          </div>
                        </label>

                        {!youtubeUploadPrivate && (
                          <div className="pt-1">
                            <label className="block text-[10px] uppercase font-mono text-ink-muted mb-1">
                              Status on YouTube
                            </label>
                            <select
                              value={youtubePrivacy}
                              onChange={(e) => setYoutubePrivacy(e.target.value)}
                              className="w-full h-8 px-2 border border-line bg-paper-card text-xs text-ink outline-none"
                            >
                              <option value="private">Private (Only you can view)</option>
                              <option value="unlisted">Unlisted (Anyone with link can view)</option>
                              <option value="public">Public (Published immediately)</option>
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* PostersHive Key warning if missing */}
              {!hasPostershiveKey && (
                <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">PostersHive API Key is missing</span>
                    <p className="text-[11px] mt-0.5 text-amber-800">
                      You must configure your PostersHive API Key in channel settings before publishing.{" "}
                      <Link
                        href={`/dashboard/channels/${channelSlug}/edit`}
                        target="_blank"
                        className="font-semibold underline text-signal"
                      >
                        Edit Channel Profile &rarr;
                      </Link>
                    </p>
                  </div>
                </div>
              )}

              {/* Status alerts */}
              {publishError && (
                <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                  <span className="leading-snug">{publishError}</span>
                </div>
              )}

              {publishSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                  <span className="font-semibold">{publishSuccess}</span>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-line mt-auto">
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => setPublishModalOpen(false)}
                  className="px-4 py-2 border border-line bg-paper-card text-xs font-semibold text-ink hover:bg-ink/5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isPublishing || !hasMaster || !hasPostershiveKey || !customTitle.trim() || selectedPlatforms.length === 0}
                  className="px-5 py-2 bg-signal hover:bg-signal-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs shadow-signal/20 transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isPublishing ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Processing Distribution...</span>
                    </>
                  ) : isScheduled ? (
                    <>
                      <Calendar size={13} />
                      <span>
                        Schedule on {selectedPlatforms.map((p) => (p === "youtube" ? "YouTube" : "TikTok")).join(" & ")}
                      </span>
                    </>
                  ) : (
                    <>
                      <Send size={13} />
                      <span>
                        Publish to {selectedPlatforms.map((p) => (p === "youtube" ? "YouTube" : "TikTok")).join(" & ")}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
