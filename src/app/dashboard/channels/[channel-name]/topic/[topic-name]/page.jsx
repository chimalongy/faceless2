"use client";

import {
  ArrowLeft,
  Image as ImageIcon,
  FileText,
  Mic,
  Film,
  Sparkles,
  Save,
  Layers,
  Braces,
  Check,
  Video,
  Loader2,
  Clock,
  Smartphone
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

import ThumbnailTab from "@/components/topic-studio/ThumbnailTab";
import ScriptTab from "@/components/topic-studio/ScriptTab";
import ScenesTab from "@/components/topic-studio/ScenesTab";
import AudioTab from "@/components/topic-studio/AudioTab";
import ImagesTab from "@/components/topic-studio/ImagesTab";
import SceneFramesTab from "@/components/topic-studio/SceneFramesTab";
import CompletedVideoTab from "@/components/topic-studio/CompletedVideoTab";
import DeleteConfirmModal from "@/components/topic-studio/DeleteConfirmModal";
import { getSceneGenerationPrompt } from "@/lib/LLMPrompts/SceneGenerationPrompt";
import { getImageIndex, sortSceneImages } from "@/lib/scene-images";

export default function TopicStudioPage() {
  const params = useParams();
  const rawChannelSlug = params?.["channel-name"] || "";
  const rawPillarSlug = params?.["content-pillar-name"];
  const rawTopicSlug = params?.["topic-name"] || "";

  const channelSlug = Array.isArray(rawChannelSlug) ? rawChannelSlug[0] : rawChannelSlug;
  const topicSlug = Array.isArray(rawTopicSlug) ? rawTopicSlug[0] : rawTopicSlug;

  const channelTitle = channelSlug
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");

  const topicTitle = topicSlug
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");

  // Studio Active Tab
  const [activeTab, setActiveTab] = useState("thumbnail");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [topicData, setTopicData] = useState(null);
  const [showShortsTitleOverlay, setShowShortsTitleOverlay] = useState(false);
  const [shortsOverlayText, setShortsOverlayText] = useState("");
  const isShort = topicData?.videoType === "short";
  const resolvedSubtitlesEnabled = isShort
    ? (topicData?.channelSubtitlesShorts !== undefined ? Boolean(topicData.channelSubtitlesShorts) : true)
    : (topicData?.channelSubtitlesLongform !== undefined ? Boolean(topicData.channelSubtitlesLongform) : false);

  const effectivePillarSlug = rawPillarSlug || topicData?.pillarSlug || null;
  const effectivePillarName =
    topicData?.pillarName ||
    (effectivePillarSlug
      ? effectivePillarSlug
          .split("-")
          .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
          .join(" ")
      : null);

  const backUrl = effectivePillarSlug
    ? `/dashboard/channels/${channelSlug}/content_pillar/${effectivePillarSlug}`
    : `/dashboard/channels/${channelSlug}`;

  const backLabel = effectivePillarName
    ? `Back to ${effectivePillarName}`
    : `Back to ${channelTitle}`;

  // 1. Thumbnail State
  const [thumbnailPrompt, setThumbnailPrompt] = useState("");
  const [thumbnailConcepts, setThumbnailConcepts] = useState([]);
  const [selectedConceptId, setSelectedConceptId] = useState(1);
  const [isEditingThumbPrompt, setIsEditingThumbPrompt] = useState(false);
  const [thumbPromptNotice, setThumbPromptNotice] = useState("");
  const [isGeneratingThumbPrompt, setIsGeneratingThumbPrompt] = useState(false);
  const [thumbnailImage, setThumbnailImage] = useState(null);
  const [isGeneratingThumbnail, setIsGeneratingThumbnail] = useState(false);
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);

  // 2. Script State
  const [scriptContent, setScriptContent] = useState("");
  const [isEditingScript, setIsEditingScript] = useState(false);
  const [scriptNotice, setScriptNotice] = useState("");
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isUpdatingScript, setIsUpdatingScript] = useState(false);

  // 3. Scenes State
  const [scenesJson, setScenesJson] = useState("[]");
  const [isEditingScenes, setIsEditingScenes] = useState(false);
  const [scenesNotice, setScenesNotice] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [isGeneratingScenes, setIsGeneratingScenes] = useState(false);
  const [isUpdatingScenes, setIsUpdatingScenes] = useState(false);

  // 4. Audio State
  const [selectedVoice, setSelectedVoice] = useState("af_heart");
  const [ttsModel, setTtsModel] = useState("kokoro");
  const [audioTheme, setAudioTheme] = useState("");
  const [audioSpeed, setAudioSpeed] = useState(1.0);
  const [bgMusic, setBgMusic] = useState("Ethereal Sub-bass & Ambient Wind");
  const [sceneAudios, setSceneAudios] = useState({});
  const [isGeneratingAllAudios, setIsGeneratingAllAudios] = useState(false);
  const [generatingSceneAudios, setGeneratingSceneAudios] = useState({});

  // 5. Images State
  const [sceneImages, setSceneImages] = useState({});
  const [isAssigningFromPool, setIsAssigningFromPool] = useState(false);

  // 6. SceneFrames (Video) State
  const [sceneVideos, setSceneVideos] = useState({});
  const [isGeneratingAllVideos, setIsGeneratingAllVideos] = useState(false);
  const [generatingSceneVideos, setGeneratingSceneVideos] = useState({});
  const [isGeneratingAllVideosModal, setIsGeneratingAllVideosModal] = useState(false);
  const [generatingSceneVideosModal, setGeneratingSceneVideosModal] = useState({});

  // 7. Completed Master Video & YouTube Publishing State
  const [completedMasterVideo, setCompletedMasterVideo] = useState(null);
  const [isRenderingMaster, setIsRenderingMaster] = useState(false);
  const [isMergingMasterModal, setIsMergingMasterModal] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [storyDescription, setStoryDescription] = useState("");
  const [postershiveApi, setPostershiveApi] = useState("");
  const [youtubeVideoId, setYoutubeVideoId] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState(null);
  const [youtubePublishedAt, setYoutubePublishedAt] = useState(null);
  const [youtubeAnaellaPostId, setYoutubeAnaellaPostId] = useState(null);
  const [youtubeStatus, setYoutubeStatus] = useState(null);
  const [tiktokPublishId, setTiktokPublishId] = useState(null);
  const [tiktokPublishedAt, setTiktokPublishedAt] = useState(null);
  const [publishedPlatforms, setPublishedPlatforms] = useState({});

  // Generic Delete Confirmation Modal State
  const [deleteModalState, setDeleteModalState] = useState({
    isOpen: false,
    title: "",
    description: "",
    confirmLabel: "Delete",
    onConfirm: () => {},
  });

  function requestDelete({ title, description, confirmLabel, onConfirm }) {
    setDeleteModalState({
      isOpen: true,
      title,
      description,
      confirmLabel: confirmLabel || "Delete",
      onConfirm: () => {
        onConfirm();
        setDeleteModalState((prev) => ({ ...prev, isOpen: false }));
      },
    });
  }

  function cancelDelete() {
    setDeleteModalState((prev) => ({ ...prev, isOpen: false }));
  }

  // Helper: Upload file to Cloudflare R2 via storage API
  async function uploadFileToR2(file, assetType, sceneIndex = null, imageIndex = null) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("channelSlug", channelSlug);
    formData.append("topicSlug", topicSlug);
    formData.append("assetType", assetType);
    if (sceneIndex !== null && sceneIndex !== undefined) formData.append("sceneIndex", sceneIndex.toString());
    if (imageIndex !== null && imageIndex !== undefined) formData.append("imageIndex", imageIndex.toString());

    const res = await fetch("/api/storage/upload", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || "Failed to upload file to Cloudflare R2");
    }

    return await res.json();
  }

  // Load global defaults on initial mount
  useEffect(() => {
    fetch("/api/settings/endpoints")
      .then((res) => res.json())
      .then((data) => {
        if (data?.showShortsTitleOverlay !== undefined) {
          setShowShortsTitleOverlay(Boolean(data.showShortsTitleOverlay));
        }
      })
      .catch(() => {});
  }, []);

  // Load topic from Neon API
  useEffect(() => {
    async function loadTopicData() {
      setLoading(true);
      try {
        const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`);
        if (res.ok) {
          const data = await res.json();
          if (data.topic) {
            const t = data.topic;
            setTopicData(t);
            if (t.thumbnailPrompt) setThumbnailPrompt(t.thumbnailPrompt);
            if (t.thumbnailConcepts) {
              const concepts = typeof t.thumbnailConcepts === "string" ? JSON.parse(t.thumbnailConcepts) : t.thumbnailConcepts;
              setThumbnailConcepts(Array.isArray(concepts) ? concepts : []);
            }
            if (t.selectedThumbnailConcept) {
              setSelectedConceptId(Number(t.selectedThumbnailConcept));
            }
            if (t.thumbnailUrl) {
              setThumbnailImage(t.thumbnailUrl);
            }
            if (t.scriptContent) setScriptContent(t.scriptContent);
            if (t.scenesJson) {
              setScenesJson(
                typeof t.scenesJson === "string"
                  ? t.scenesJson
                  : JSON.stringify(t.scenesJson, null, 2)
              );
            }
            let masterKey = null;
            let masterName = `${topicSlug}-master.mp4`;
            if (Array.isArray(t.assets)) {
              const masterAsset = t.assets.find((a) => a.assetType === "completedvideo");
              if (masterAsset) {
                masterKey = masterAsset.fileKey || null;
                if (masterAsset.fileName) masterName = masterAsset.fileName;
              }
            }

            if (t.masterVideoUrl) {
              setCompletedMasterVideo({
                url: t.masterVideoUrl,
                key: masterKey,
                name: masterName,
              });
            }

            if (t.storyDescription) setStoryDescription(t.storyDescription);
            if (t.postershiveApi) setPostershiveApi(t.postershiveApi);
            setYoutubeVideoId(t.youtubeVideoId || null);
            setYoutubeUrl(t.youtubeUrl || null);
            setYoutubePublishedAt(t.youtubePublishedAt || null);
            setYoutubeAnaellaPostId(t.youtubeAnaellaPostId || null);
            setYoutubeStatus(t.youtubeStatus || null);
            setTiktokPublishId(t.tiktokPublishId || null);
            setTiktokPublishedAt(t.tiktokPublishedAt || null);
            if (t.publishedPlatforms) setPublishedPlatforms(t.publishedPlatforms);

            // Populate assets from database
            if (Array.isArray(t.assets)) {
              const audios = {};
              const images = {};
              const videos = {};
              t.assets.forEach((asset) => {
                if (asset.assetType === "thumbnail" && !t.thumbnailUrl) {
                  setThumbnailImage(asset.fileUrl);
                } else if (asset.assetType === "completedvideo") {
                  setCompletedMasterVideo((prev) => ({
                    url: prev?.url || asset.fileUrl,
                    key: asset.fileKey || prev?.key || null,
                    name: asset.fileName || prev?.name || `${topicSlug}-master.mp4`,
                  }));
                } else if (asset.assetType === "audio" && asset.sceneIndex) {
                  audios[asset.sceneIndex] = {
                    url: asset.fileUrl,
                    key: asset.fileKey,
                    name: asset.fileName || `Scene ${asset.sceneIndex} Audio`,
                    duration: "00:20",
                  };
                } else if (asset.assetType === "image" && asset.sceneIndex) {
                  const sIdx = Number(asset.sceneIndex);
                  const frameIndex = getImageIndex(asset.fileName, sIdx);
                  const imgObj = {
                    url: asset.fileUrl,
                    key: asset.fileKey,
                    name: asset.fileName || `Scene ${sIdx} Image ${frameIndex}`,
                    imageIndex: frameIndex,
                  };
                  if (!images[sIdx]) {
                    images[sIdx] = {
                      url: asset.fileUrl,
                      key: asset.fileKey,
                      name: asset.fileName || `Scene ${sIdx} Image 1`,
                      images: [imgObj],
                    };
                  } else {
                    if (!images[sIdx].images) {
                      images[sIdx].images = [
                        {
                          url: images[sIdx].url,
                          key: images[sIdx].key,
                          name: images[sIdx].name,
                          imageIndex: getImageIndex(images[sIdx].name, sIdx),
                        }
                      ];
                    }
                    images[sIdx].images.push(imgObj);
                  }
                } else if (asset.assetType === "video" && asset.sceneIndex) {
                  videos[asset.sceneIndex] = {
                    url: asset.fileUrl,
                    key: asset.fileKey,
                    name: asset.fileName || `Scene ${asset.sceneIndex} Video`,
                  };
                }
              });
              // Ensure images are strictly ordered by frame index (e.g. 1, 2, 3...)
              Object.keys(images).forEach((sNum) => {
                if (Array.isArray(images[sNum]?.images) && images[sNum].images.length > 1) {
                  images[sNum].images = sortSceneImages(images[sNum].images, sNum);
                  if (images[sNum].images[0]) {
                    images[sNum].url = images[sNum].images[0].url;
                    images[sNum].key = images[sNum].images[0].key;
                    images[sNum].name = images[sNum].images[0].name;
                  }
                }
              });

              if (Object.keys(audios).length > 0) setSceneAudios(audios);
              if (Object.keys(images).length > 0) setSceneImages(images);
              if (Object.keys(videos).length > 0) setSceneVideos(videos);
            }
          }
        }

        // Fetch channel default voice & postershive API key
        try {
          const channelRes = await fetch(`/api/channels/${channelSlug}`);
          if (channelRes.ok) {
            const cData = await channelRes.json();
            if (cData?.channel?.defaultVoice) {
              setSelectedVoice(cData.channel.defaultVoice);
            }
            if (cData?.channel?.ttsModel) {
              setTtsModel(cData.channel.ttsModel);
            }
            if (cData?.channel?.audioTheme) {
              setAudioTheme(cData.channel.audioTheme);
            }
            if (cData?.channel?.postershiveApi) {
              setPostershiveApi(cData.channel.postershiveApi);
            }
          }
        } catch (cErr) {
          console.warn("Could not load channel configuration:", cErr);
        }
      } catch (err) {
        console.warn("Could not load topic data from API:", err);
      } finally {
        setLoading(false);
      }
    }

    loadTopicData();
  }, [channelSlug, topicSlug]);

  // Thumbnail Handlers
  function triggerThumbPromptNotice(msg) {
    setThumbPromptNotice(msg);
    setTimeout(() => setThumbPromptNotice(""), 3000);
  }

  function handleClearThumbPrompt() {
    requestDelete({
      title: "Delete Thumbnail Prompt",
      description: "Are you sure you want to delete the entire thumbnail prompt text?",
      confirmLabel: "Delete Prompt",
      onConfirm: async () => {
        setThumbnailPrompt("");
        try {
          await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ thumbnailPrompt: "" }),
          });
        } catch {}
        triggerThumbPromptNotice("Thumbnail prompt cleared.");
      },
    });
  }

  async function handleGenerateThumbPrompt() {
    setIsGeneratingThumbPrompt(true);
    try {
      const res = await fetch(
        `/api/channels/${channelSlug}/topics/${topicSlug}/generate-thumbnail-prompt`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        }
      );

      const data = await res.json();
      if (res.ok && (data.thumbnailPrompt || data.thumbnailConcepts)) {
        if (data.thumbnailPrompt) {
          setThumbnailPrompt(data.thumbnailPrompt);
        }
        if (Array.isArray(data.thumbnailConcepts) && data.thumbnailConcepts.length > 0) {
          setThumbnailConcepts(data.thumbnailConcepts);
          setSelectedConceptId(1);
        }
        toast.success("Thumbnail concepts generated successfully!");
        triggerThumbPromptNotice("Thumbnail concepts generated.");
      } else {
        toast.error(data.error || "Failed to generate thumbnail prompt.");
      }
    } catch (err) {
      console.error("Error generating thumbnail prompt:", err);
      toast.error("Error generating prompt: " + err.message);
    } finally {
      setIsGeneratingThumbPrompt(false);
    }
  }

  async function handleSelectConcept(concept) {
    if (!concept) return;
    setSelectedConceptId(concept.id);
    if (concept.prompt) {
      setThumbnailPrompt(concept.prompt);
    }
    try {
      await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thumbnailPrompt: concept.prompt,
          selectedThumbnailConcept: concept.id,
        }),
      });
    } catch (err) {
      console.error("Failed to persist selected concept:", err);
    }
  }

  async function handleUpdateThumbPrompt() {
    setIsEditingThumbPrompt(false);
    try {
      await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thumbnailPrompt }),
      });
    } catch {}
    triggerThumbPromptNotice("Thumbnail prompt updated.");
  }

  async function handleThumbnailUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingThumbnail(true);
    try {
      const result = await uploadFileToR2(file, "thumbnail");
      setThumbnailImage(result.publicUrl);

      // Instantly persist to Neon DB so it survives full page reloads
      await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thumbnailUrl: result.publicUrl }),
      });
      triggerThumbPromptNotice("Thumbnail uploaded & saved.");
    } catch (err) {
      console.error("Failed to upload thumbnail:", err);
      triggerThumbPromptNotice("Upload failed: " + err.message);
    } finally {
      setIsUploadingThumbnail(false);
    }
  }

  function handleClearThumbnail() {
    requestDelete({
      title: "Clear Thumbnail Image",
      description: "Are you sure you want to clear the current thumbnail preview image?",
      confirmLabel: "Clear Image",
      onConfirm: async () => {
        setThumbnailImage(null);
        try {
          await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ thumbnailUrl: "" }),
          });
        } catch {}
        triggerThumbPromptNotice("Thumbnail cleared.");
      },
    });
  }

  async function handleGenerateThumbnail() {
    const promptToUse = (thumbnailPrompt || "").trim();
    if (!promptToUse) {
      toast.error("Please generate or enter a thumbnail prompt before generating the thumbnail image.");
      triggerThumbPromptNotice("Please provide a prompt first.");
      return;
    }

    setIsGeneratingThumbnail(true);
    triggerThumbPromptNotice("Generating thumbnail with AI...");

    try {
      const res = await fetch(
        `/api/channels/${channelSlug}/topics/${topicSlug}/generate-thumbnail`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customPrompt: promptToUse,
            isShort: Boolean(isShort),
          }),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.thumbnailUrl) {
        setThumbnailImage(data.thumbnailUrl);
        toast.success("Thumbnail generated successfully!");
        triggerThumbPromptNotice("Thumbnail image generated.");
      } else {
        toast.error(data.error || "Failed to generate thumbnail image.");
        triggerThumbPromptNotice("Generation failed: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Error generating thumbnail:", err);
      toast.error("Error generating thumbnail: " + err.message);
      triggerThumbPromptNotice("Error: " + err.message);
    } finally {
      setIsGeneratingThumbnail(false);
    }
  }

  // Script Handlers
  function triggerScriptNotice(msg) {
    setScriptNotice(msg);
    setTimeout(() => setScriptNotice(""), 4000);
  }

  function handleClearScript() {
    requestDelete({
      title: "Delete Entire Script",
      description: "Are you sure you want to delete the entire voiceover script text?",
      confirmLabel: "Delete Script",
      onConfirm: async () => {
        setScriptContent("");
        try {
          await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scriptContent: "" }),
          });
        } catch {}
        triggerScriptNotice("Script content cleared.");
      },
    });
  }

  async function handleUpdateScript() {
    setIsUpdatingScript(true);
    try {
      await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scriptContent }),
      });
      triggerScriptNotice("Script successfully updated.");
    } catch (err) {
      triggerScriptNotice("Update failed: " + err.message);
    } finally {
      setIsUpdatingScript(false);
    }
  }

  async function handleGenerateScript() {
    setIsGeneratingScript(true);
    triggerScriptNotice("Generating complete long-form script with Cloudflare AI...");
    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-script`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to autogenerate script");
      }

      if (data.scriptContent) {
        setScriptContent(data.scriptContent);
        triggerScriptNotice(`Script generated successfully using ${data.accountUsed || "LLM Account"} (${data.wordCount || 0} words).`);
      } else {
        throw new Error("No script content received from generator.");
      }
    } catch (err) {
      console.error("Script generation error:", err);
      triggerScriptNotice(`Generation failed: ${err.message}`);
      toast.error(err.message, { duration: 6000 });
    } finally {
      setIsGeneratingScript(false);
    }
  }

  // Scenes Handlers
  function triggerScenesNotice(msg) {
    setScenesNotice(msg);
    setTimeout(() => setScenesNotice(""), 4000);
  }

  function handleClearScenes() {
    requestDelete({
      title: "Delete All Scenes",
      description: "Are you sure you want to delete all structured scene definitions in this JSON array? It will be reset to an empty array.",
      confirmLabel: "Delete All Scenes",
      onConfirm: async () => {
        setScenesJson("[]");
        setJsonError("");
        try {
          await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scenesJson: "[]" }),
          });
        } catch {}
        triggerScenesNotice("Scenes JSON cleared.");
      },
    });
  }

  async function handleUpdateScenes() {
    setIsUpdatingScenes(true);
    try {
      const parsed = JSON.parse(scenesJson);
      const formatted = JSON.stringify(parsed, null, 2);
      setScenesJson(formatted);
      setJsonError("");

      await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenesJson: formatted }),
      });

      triggerScenesNotice("Scenes JSON validated & updated in database.");
    } catch (err) {
      setJsonError("Invalid JSON: " + err.message);
      triggerScenesNotice("Validation failed: " + err.message);
    } finally {
      setIsUpdatingScenes(false);
    }
  }

  async function handleGenerateScenes() {
    // 1. Client-side upfront validation
    try {
      getSceneGenerationPrompt({
        channelName: topicData?.channelName || channelTitle,
        channelNiche: topicData?.channelNiche,
        channelSubNiche: topicData?.channelSubNiche,
        channelDescription: topicData?.channelDescription,
        channelMission: topicData?.channelMission,
        channelImageTheme: topicData?.channelImageTheme,
        contentPillarName: topicData?.pillarName,
        contentPillarCategoryTag: topicData?.pillarTag,
        contentPillarTone: topicData?.pillarTone,
        contentPillarDescription: topicData?.pillarDescription,
        useMainCharacter: Boolean(topicData?.pillarUseMainCharacter),
        mainCharacterDescription: topicData?.pillarMainCharacterDescription,
        activeScript: (scriptContent || topicData?.scriptContent || "").trim(),
      });
    } catch (valErr) {
      toast.error(valErr.message, { duration: 7000 });
      triggerScenesNotice(valErr.message);
      return;
    }

    setIsGeneratingScenes(true);
    triggerScenesNotice("Generating scenes & image prompts with AI...");
    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-scenes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to autogenerate scenes");
      }

      if (Array.isArray(data.scenes) && data.scenes.length > 0) {
        const formatted = JSON.stringify(data.scenes, null, 2);
        setScenesJson(formatted);
        setJsonError("");
        toast.success(`Generated ${data.totalScenes || data.scenes.length} scenes.`);
        triggerScenesNotice(`Successfully generated ${data.totalScenes || data.scenes.length} scenes using ${data.accountUsed || "LLM Account"}.`);
      } else {
        throw new Error("No scenes were returned by the generator.");
      }
    } catch (err) {
      console.error("Scenes generation error:", err);
      toast.error(err.message, { duration: 7000 });
      triggerScenesNotice(`Generation failed: ${err.message}`);
    } finally {
      setIsGeneratingScenes(false);
    }
  }

  // Audio Handlers
  async function handleUploadSceneAudio(sceneNum, file) {
    if (!file) return;
    try {
      const result = await uploadFileToR2(file, "audio", sceneNum);
      setSceneAudios((prev) => ({
        ...prev,
        [sceneNum]: {
          url: result.publicUrl,
          name: file.name,
          duration: "00:20",
        },
      }));
    } catch {
      const url = URL.createObjectURL(file);
      setSceneAudios((prev) => ({
        ...prev,
        [sceneNum]: {
          url,
          name: file.name,
          duration: "00:20",
        },
      }));
    }
  }

  function handleDeleteSceneAudio(sceneNum) {
    requestDelete({
      title: `Delete Scene ${sceneNum} Audio`,
      description: `Are you sure you want to delete the audio file for Scene ${sceneNum}?`,
      confirmLabel: "Delete Audio",
      onConfirm: async () => {
        const audioData = sceneAudios[sceneNum] || sceneAudios[String(sceneNum)] || sceneAudios[Number(sceneNum)];
        if (audioData?.key || audioData?.url) {
          try {
            await fetch("/api/storage/delete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                key: audioData?.key,
                url: audioData?.url,
                channelSlug,
                topicSlug,
                assetType: "audio",
                sceneIndex: sceneNum,
              }),
            });
          } catch (err) {
            console.warn("Could not delete audio file from R2:", err);
          }
        }
        setSceneAudios((prev) => {
          const next = { ...prev };
          delete next[sceneNum];
          delete next[String(sceneNum)];
          delete next[Number(sceneNum)];
          return next;
        });
        toast.success(`Scene ${sceneNum} audio deleted.`);
      },
    });
  }

  function handleDeleteMultipleSceneAudios(sceneNumbers = []) {
    if (!sceneNumbers || sceneNumbers.length === 0) return;
    const count = sceneNumbers.length;

    requestDelete({
      title: `Delete ${count} Scene Audio Track${count > 1 ? "s" : ""}`,
      description: `Are you sure you want to delete narration audio for ${count} selected scene${count > 1 ? "s" : ""}? This will permanently remove the audio files from Cloudflare R2 and the database.`,
      confirmLabel: `Delete ${count} Audio Track${count > 1 ? "s" : ""}`,
      onConfirm: async () => {
        const deletePromises = sceneNumbers.map(async (sNum) => {
          const audioData = sceneAudios[sNum] || sceneAudios[String(sNum)] || sceneAudios[Number(sNum)];
          if (audioData?.key || audioData?.url) {
            try {
              await fetch("/api/storage/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  key: audioData?.key,
                  url: audioData?.url,
                  channelSlug,
                  topicSlug,
                  assetType: "audio",
                  sceneIndex: sNum,
                }),
              });
            } catch (err) {
              console.warn(`Could not delete scene ${sNum} audio from R2:`, err);
            }
          }
        });

        await Promise.allSettled(deletePromises);

        setSceneAudios((prev) => {
          const next = { ...prev };
          sceneNumbers.forEach((sNum) => {
            delete next[sNum];
            delete next[String(sNum)];
            delete next[Number(sNum)];
          });
          return next;
        });

        toast.success(`Deleted ${count} scene audio track${count > 1 ? "s" : ""}.`);
      },
    });
  }

  async function handleGenerateSceneAudio(sceneNum) {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }
    const scene = parsed.find((s) => Number(s.scene_number) === Number(sceneNum));
    const scriptText = scene?.audio_text || scene?.narration || scene?.script || scene?.text || "";

    if (!scriptText.trim()) {
      toast.error(`Scene ${sceneNum} has no narration text defined.`);
      return;
    }

    setGeneratingSceneAudios((prev) => ({ ...prev, [sceneNum]: true }));

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-audio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneIndex: sceneNum,
          scriptText,
          voice: selectedVoice,
          speed: audioSpeed,
          ttsModel,
          instruct: audioTheme,
          audioTheme: audioTheme,
        }),
      });

      const data = await res.json();
      if (res.ok && data.audioUrl) {
        setSceneAudios((prev) => ({
          ...prev,
          [sceneNum]: {
            url: data.audioUrl,
            key: data.key,
            name: `Scene ${sceneNum} Audio.wav`,
            duration: data.durationEstimate || "00:20",
            endpointUsed: data.endpointUsed,
          },
        }));
        toast.success(`Scene ${sceneNum} narration synthesized!`);
      } else {
        toast.error(data.error || "Failed to synthesize audio narration.");
      }
    } catch (err) {
      console.error(`Error generating audio for Scene ${sceneNum}:`, err);
      toast.error("Error generating audio: " + err.message);
    } finally {
      setGeneratingSceneAudios((prev) => ({ ...prev, [sceneNum]: false }));
    }
  }

  async function handleGenerateAllAudios() {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }

    if (!parsed || parsed.length === 0) {
      toast.error("No scenes found in this topic.");
      return;
    }

    // Filter out scenes that already have audio
    const scenesToGenerate = parsed.filter((scene) => {
      const sNum = scene.scene_number;
      const existing = sceneAudios[sNum] || sceneAudios[String(sNum)] || sceneAudios[Number(sNum)];
      return !existing || !existing.url;
    });

    if (scenesToGenerate.length === 0) {
      toast("All scenes already have audio narration synthesized.", {
        icon: "✨",
        style: {
          background: "#f0fdf4",
          color: "#166534",
          border: "1px solid #bbf7d0",
        },
      });
      return;
    }

    setIsGeneratingAllAudios(true);
    toast(`Synthesizing narration for ${scenesToGenerate.length} remaining scene(s)...`, {
      icon: "🎙️",
    });

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-audio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenes: scenesToGenerate,
          voice: selectedVoice,
          speed: audioSpeed,
          ttsModel,
          instruct: audioTheme,
          audioTheme: audioTheme,
        }),
      });

      const data = await res.json();
      if (res.status === 202 && data.accepted && data.jobId) {
        toast(`Modal accepted the batch. Audio will appear as each scene is saved.`, { icon: "🎙️" });
        const statusUrl = `/api/channels/${channelSlug}/topics/${topicSlug}/audio-generation/${encodeURIComponent(data.jobId)}`;
        const deadline = Date.now() + 70 * 60 * 1000;

        while (Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 5000));
          const statusResponse = await fetch(statusUrl, { cache: "no-store" });
          const job = await statusResponse.json().catch(() => ({}));
          if (!statusResponse.ok && statusResponse.status !== 202) {
            throw new Error(job.error || "Could not check bulk audio progress.");
          }

          if (Array.isArray(job.results) && job.results.length > 0) {
            setSceneAudios((prev) => {
              const next = { ...prev };
              for (const audio of job.results) {
                if (audio.success && audio.public_url) {
                  next[audio.scene_index] = {
                    url: audio.public_url,
                    key: audio.r2_key,
                    name: `Scene ${audio.scene_index} Audio.wav`,
                    duration: audio.duration ? `${audio.duration}s` : "00:20",
                    endpointUsed: "fish-s2-pro",
                  };
                }
              }
              return next;
            });
          }

          if (["completed", "completed_with_errors", "failed"].includes(job.status)) {
            const succeeded = Number(job.succeededScenes) || 0;
            const failed = Number(job.failedScenes) || 0;
            if (job.status === "completed") {
              toast.success(`Generated ${succeeded} scene audio track(s).`);
            } else if (job.status === "completed_with_errors") {
              toast.error(`Audio generation finished: ${succeeded} succeeded, ${failed} failed.`);
            } else {
              toast.error(job.error || `Audio generation failed (${failed} scene(s)).`);
            }
            return;
          }
        }

        throw new Error("Modal is still processing this batch. It continues independently; refresh the topic later to load saved audio.");
      }

      if (res.ok && Array.isArray(data.results)) {
        let successCount = 0;
        setSceneAudios((prev) => {
          const next = { ...prev };
          data.results.forEach((r) => {
            if (r.success && r.audioUrl) {
              successCount++;
              next[r.sceneIndex] = {
                url: r.audioUrl,
                key: r.key,
                name: `Scene ${r.sceneIndex} Audio.wav`,
                duration: r.durationEstimate || "00:20",
                endpointUsed: r.endpointUsed,
              };
            }
          });
          return next;
        });
        toast.success(`Synthesized ${successCount} scene narration track(s) successfully!`);
      } else {
        toast.error(data.error || "Failed to generate all audios.");
      }
    } catch (err) {
      console.error("Error generating all audios:", err);
      toast.error("Error generating audios: " + err.message);
    } finally {
      setIsGeneratingAllAudios(false);
    }
  }

  // Images Handlers
  async function handleUploadSceneImage(sceneNum, file, imageIndex = null) {
    if (!file) return;
    try {
      const result = await uploadFileToR2(file, "image", sceneNum, imageIndex);
      setSceneImages((prev) => {
        const next = { ...prev };
        const current = next[sceneNum] || {
          url: result.publicUrl,
          key: result.key,
          name: file.name,
          images: [],
        };

        let newImages = Array.isArray(current.images) ? [...current.images] : [];
        const newImgObj = {
          url: result.publicUrl,
          key: result.key,
          name: result.fileName || file.name,
        };

        if (imageIndex !== null && imageIndex !== undefined) {
          const targetIdx = imageIndex - 1;
          if (targetIdx >= 0 && targetIdx < newImages.length) {
            newImages[targetIdx] = newImgObj;
          } else {
            while (newImages.length < targetIdx) {
              newImages.push(null);
            }
            newImages[targetIdx] = newImgObj;
          }
          newImages = newImages.filter(Boolean);
        } else {
          if (newImages.length === 0) {
            newImages = [newImgObj];
          } else {
            newImages[0] = newImgObj;
          }
        }

        next[sceneNum] = {
          ...current,
          url: newImages[0]?.url || result.publicUrl,
          key: newImages[0]?.key || result.key,
          name: newImages[0]?.name || file.name,
          images: newImages,
        };
        return next;
      });
      toast.success(`Scene ${sceneNum} ${imageIndex ? `Frame ${imageIndex}` : "image"} uploaded.`);
    } catch (err) {
      console.error("Upload error:", err);
      toast.error(`Upload failed: ${err.message}`);
    }
  }

  function handleDeleteSceneImage(sceneNum, imageIndex = null, imageKey = null, imageUrl = null) {
    const isSingleFrame = imageIndex !== null && imageIndex !== undefined;
    requestDelete({
      title: isSingleFrame ? `Delete Scene ${sceneNum} Frame ${imageIndex}` : `Delete Scene ${sceneNum} Images`,
      description: isSingleFrame
        ? `Are you sure you want to delete Frame #${imageIndex} for Scene ${sceneNum}?`
        : `Are you sure you want to delete all visual assets for Scene ${sceneNum}?`,
      confirmLabel: isSingleFrame ? `Delete Frame ${imageIndex}` : "Delete All Images",
      onConfirm: async () => {
        const current = sceneImages[sceneNum] || sceneImages[String(sceneNum)] || sceneImages[Number(sceneNum)];
        
        if (isSingleFrame) {
          const targetImg = current?.images?.[imageIndex - 1];
          const targetKey = imageKey || targetImg?.key;
          const targetUrl = imageUrl || targetImg?.url;
          
          if (targetKey || targetUrl) {
            try {
              await fetch("/api/storage/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  key: targetKey,
                  url: targetUrl,
                  channelSlug,
                  topicSlug,
                  assetType: "image",
                  sceneIndex: sceneNum,
                }),
              });
            } catch (err) {
              console.warn("Could not delete frame from R2:", err);
            }
          }

          setSceneImages((prev) => {
            const next = { ...prev };
            const sData = next[sceneNum];
            if (!sData) return next;
            const updatedImages = (sData.images || []).filter((_, idx) => idx !== (imageIndex - 1));
            if (updatedImages.length === 0) {
              delete next[sceneNum];
              delete next[String(sceneNum)];
              delete next[Number(sceneNum)];
            } else {
              next[sceneNum] = {
                ...sData,
                url: updatedImages[0]?.url,
                key: updatedImages[0]?.key,
                name: updatedImages[0]?.name,
                images: updatedImages,
              };
            }
            return next;
          });
          toast.success(`Scene ${sceneNum} Frame #${imageIndex} deleted.`);
        } else {
          // Delete all images for this scene
          const keysToDelete = (current?.images || []).map(img => img.key).filter(Boolean);
          if (keysToDelete.length > 0) {
            for (const k of keysToDelete) {
              try {
                await fetch("/api/storage/delete", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    key: k,
                    channelSlug,
                    topicSlug,
                    assetType: "image",
                    sceneIndex: sceneNum,
                  }),
                });
              } catch {}
            }
          } else if (current?.key || current?.url) {
            try {
              await fetch("/api/storage/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  key: current?.key,
                  url: current?.url,
                  channelSlug,
                  topicSlug,
                  assetType: "image",
                  sceneIndex: sceneNum,
                }),
              });
            } catch {}
          }

          setSceneImages((prev) => {
            const next = { ...prev };
            delete next[sceneNum];
            delete next[String(sceneNum)];
            delete next[Number(sceneNum)];
            return next;
          });
          toast.success(`Scene ${sceneNum} images deleted.`);
        }
      },
    });
  }

  function handleDeleteMultipleSceneImages(sceneNumbers = []) {
    if (!sceneNumbers || sceneNumbers.length === 0) return;
    const count = sceneNumbers.length;

    requestDelete({
      title: `Delete ${count} Scene Image${count > 1 ? "s" : ""}`,
      description: `Are you sure you want to delete the images for ${count} selected scene${count > 1 ? "s" : ""}? This will permanently remove the files from Cloudflare R2 and the database.`,
      confirmLabel: `Delete ${count} Image${count > 1 ? "s" : ""}`,
      onConfirm: async () => {
        const deletePromises = sceneNumbers.map(async (sNum) => {
          const imgData = sceneImages[sNum] || sceneImages[String(sNum)] || sceneImages[Number(sNum)];
          if (imgData?.key || imgData?.url) {
            try {
              await fetch("/api/storage/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  key: imgData?.key,
                  url: imgData?.url,
                  channelSlug,
                  topicSlug,
                  assetType: "image",
                  sceneIndex: sNum,
                }),
              });
            } catch (err) {
              console.warn(`Could not delete image for scene ${sNum}:`, err);
            }
          }
        });

        await Promise.all(deletePromises);

        setSceneImages((prev) => {
          const next = { ...prev };
          sceneNumbers.forEach((sNum) => {
            delete next[sNum];
            delete next[String(sNum)];
            delete next[Number(sNum)];
          });
          return next;
        });

        toast.success(`Deleted ${count} scene image${count > 1 ? "s" : ""}.`);
      },
    });
  }

  const [isGeneratingAllImages, setIsGeneratingAllImages] = useState(false);
  const [generatingSceneImages, setGeneratingSceneImages] = useState({});
  const [isExtractingZip, setIsExtractingZip] = useState(false);

  async function handleUploadZipImages(file, onProgress) {
    if (!file) return;
    setIsExtractingZip(true);
    toast("Uploading ZIP to R2 and extracting scene images...", {
      icon: "📦",
    });

    try {
      let zipFileKey = null;

      // 1. Direct-to-R2 presigned upload with real-time byte tracking (essential for archives > 4MB)
      try {
        console.log(`[ZIP Upload] Requesting presigned URL for ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)...`);
        if (onProgress) {
          onProgress({
            percent: 0,
            stage: "Requesting R2 presigned upload URL...",
            status: "uploading",
          });
        }

        const presignRes = await fetch("/api/storage/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || "application/zip",
            channelSlug,
            topicSlug,
            assetType: "temp_zip",
          }),
        });

        if (!presignRes.ok) {
          const presignError = await presignRes.json().catch(() => ({}));
          throw new Error(presignError.error || `Presign request failed (${presignRes.status})`);
        }

        const presignData = await presignRes.json();
        if (!presignData.uploadUrl || !presignData.key) {
          throw new Error("Invalid presigned URL received from server");
        }

        console.log("[ZIP Upload] Uploading directly from browser to Cloudflare R2 with real-time progress...");
        
        // Upload using XMLHttpRequest to get actual real-time byte progress
        await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("PUT", presignData.uploadUrl, true);
          
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
              const percent = Math.min(99, Math.round((e.loaded / e.total) * 100));
              const uploadedMB = (e.loaded / 1024 / 1024).toFixed(1);
              const totalMB = (e.total / 1024 / 1024).toFixed(1);
              if (onProgress) {
                onProgress({
                  percent,
                  stage: `Uploading to Cloudflare R2: ${uploadedMB}MB / ${totalMB}MB (${percent}%)`,
                  status: "uploading",
                });
              }
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`R2 direct upload failed (${xhr.status}). Check R2 CORS settings.`));
            }
          };

          xhr.onerror = () => {
            reject(new Error("R2 upload network error. Please ensure Cloudflare R2 CORS allows PUT requests."));
          };

          xhr.ontimeout = () => {
            reject(new Error("R2 upload timed out."));
          };

          xhr.send(file);
        });

        zipFileKey = presignData.key;
        console.log("[ZIP Upload] R2 upload successful, key:", zipFileKey);
      } catch (presignErr) {
        console.error("[ZIP Upload] Direct upload error:", presignErr);
        if (file.size > 4 * 1024 * 1024) {
          // File is too large for serverless relay fallback (Vercel 4.5MB limit)
          throw new Error(
            presignErr.message || "Failed to upload large ZIP to Cloudflare R2. Check your R2 bucket CORS settings."
          );
        }
      }

      if (onProgress) {
        onProgress({
          percent: 100,
          stage: "Upload to R2 complete! Trigger.dev worker unpacking & mapping images...",
          status: "processing",
        });
      }

      let res;
      if (zipFileKey) {
        // Dispatch task passing lightweight R2 key (<200 bytes JSON)
        console.log("[ZIP Upload] Dispatching extraction task via R2 key...");
        res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/extract-zip`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ zipFileKey }),
        });
      } else {
        // Small file fallback (<4MB only)
        console.log("[ZIP Upload] Falling back to serverless formData relay...");
        const formData = new FormData();
        formData.append("file", file);
        res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/extract-zip`, {
          method: "POST",
          body: formData,
        });
      }

      const data = await res.json();
      if (res.ok && (Array.isArray(data.images) || data.thumbnail)) {
        if (Array.isArray(data.images) && data.images.length > 0) {
          setSceneImages((prev) => {
            const next = { ...prev };
            // First, cleanly reset scenes present in the extracted ZIP to avoid stale images
            const extractedScenes = new Set(data.images.map((img) => Number(img.sceneIndex)).filter(Boolean));
            extractedScenes.forEach((sNum) => {
              delete next[sNum];
              delete next[String(sNum)];
            });

            data.images.forEach((img) => {
              const sIdx = Number(img.sceneIndex);
              const frameIdx = img.imageIndex || getImageIndex(img.fileName, sIdx);
              const imgObj = {
                url: img.publicUrl,
                key: img.key,
                name: img.fileName || `Scene ${sIdx} Image ${frameIdx}`,
                imageIndex: frameIdx,
              };

              if (!next[sIdx]) {
                next[sIdx] = {
                  url: img.publicUrl,
                  key: img.key,
                  name: img.fileName || `Scene ${sIdx} Image 1`,
                  images: [imgObj],
                };
              } else {
                next[sIdx].images.push(imgObj);
              }
            });

            // Ensure extracted images are sorted strictly by frame index
            Object.keys(next).forEach((sIdx) => {
              if (Array.isArray(next[sIdx]?.images) && next[sIdx].images.length > 1) {
                next[sIdx].images = sortSceneImages(next[sIdx].images, sIdx);
                if (next[sIdx].images[0]) {
                  next[sIdx].url = next[sIdx].images[0].url;
                  next[sIdx].key = next[sIdx].images[0].key;
                  next[sIdx].name = next[sIdx].images[0].name;
                }
              }
            });

            return next;
          });
        }
        if (data.thumbnail?.publicUrl) {
          setThumbnailImage(data.thumbnail.publicUrl);
        }
        const thumbMsg = data.thumbnail ? " and thumbnail" : "";
        toast.success(`Successfully unpacked & mapped ${data.extractedCount || data.images?.length || 0} scene image(s)${thumbMsg}!`);
      } else {
        toast.error(data.error || "Failed to extract images from ZIP.");
      }
    } catch (err) {
      console.error("Error extracting ZIP:", err);
      toast.error("Error extracting ZIP: " + err.message);
    } finally {
      setIsExtractingZip(false);
    }
  }

  async function handleGenerateSceneImage(sceneNum, imageIndex = null) {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }
    const scene = parsed.find((s) => Number(s.scene_number) === Number(sceneNum));
    let prompt = "";
    if (imageIndex !== null && imageIndex !== undefined && Array.isArray(scene?.images) && scene.images[imageIndex - 1]) {
      prompt = scene.images[imageIndex - 1].image_prompt || scene.images[imageIndex - 1].prompt || "";
    } else {
      prompt = scene?.image_prompt || scene?.images?.[0]?.image_prompt || "";
    }

    if (!prompt) {
      toast.error(`Scene ${sceneNum} ${imageIndex ? `Frame ${imageIndex}` : ""} has no prompt defined.`);
      return;
    }

    const targetImage = (imageIndex !== null && imageIndex !== undefined && Array.isArray(scene?.images) && scene.images[imageIndex - 1])
      ? scene.images[imageIndex - 1]
      : (scene?.images?.[0] || scene);

    const shotType = targetImage?.shot_type || targetImage?.shotType || scene?.shot_type || scene?.shotType || "";
    const cameraAngle = targetImage?.camera_angle || targetImage?.cameraAngle || scene?.camera_angle || scene?.cameraAngle || "";
    const lens = targetImage?.lens || scene?.lens || "";

    const genKey = imageIndex ? `${sceneNum}_${imageIndex}` : sceneNum;
    setGeneratingSceneImages((prev) => ({ ...prev, [genKey]: true, [sceneNum]: true }));

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneIndex: sceneNum,
          imageIndex: imageIndex || 1,
          prompt,
          shotType,
          cameraAngle,
          lens,
          width: isShort ? 768 : 1376,
          height: isShort ? 1376 : 768,
        }),
      });

      const data = await res.json();
      if (res.ok && data.imageUrl) {
        setSceneImages((prev) => {
          const next = { ...prev };
          const current = next[sceneNum] || {
            url: data.imageUrl,
            key: data.key,
            name: data.name || `Scene ${sceneNum} Image`,
            endpointUsed: data.endpointUsed,
            images: [],
          };
          let newImages = Array.isArray(current.images) ? [...current.images] : [];
          const targetIndex = imageIndex ? Number(imageIndex) : 1;
          const newImg = {
            url: data.imageUrl,
            key: data.key,
            name: data.name || `Scene ${sceneNum} Image ${targetIndex}`,
            endpointUsed: data.endpointUsed,
            imageIndex: targetIndex,
          };

          const existingIdx = newImages.findIndex(
            (img, idx) => getImageIndex(img, sceneNum) === targetIndex || img.imageIndex === targetIndex || (targetIndex === 1 && idx === 0 && newImages.length <= 1)
          );
          if (existingIdx >= 0) {
            newImages[existingIdx] = newImg;
          } else {
            newImages.push(newImg);
          }

          newImages = sortSceneImages(newImages, sceneNum);
          next[sceneNum] = {
            ...current,
            url: newImages[0]?.url || data.imageUrl,
            key: newImages[0]?.key || data.key,
            name: newImages[0]?.name,
            endpointUsed: data.endpointUsed,
            images: newImages,
          };
          return next;
        });
        toast.success(`Scene ${sceneNum} ${imageIndex ? `Frame ${imageIndex}` : "image"} generated!`);
      } else {
        toast.error(data.error || "Failed to generate image.");
      }
    } catch (err) {
      console.error(`Error generating image for Scene ${sceneNum}:`, err);
      toast.error("Error generating image: " + err.message);
    } finally {
      setGeneratingSceneImages((prev) => ({ ...prev, [genKey]: false, [sceneNum]: false }));
    }
  }

  async function handleGenerateAllImages() {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }

    if (!parsed || parsed.length === 0) {
      toast.error("No scenes found in this topic.");
      return;
    }

    // Filter out scenes where all required image frames are already generated/uploaded
    const scenesToGenerate = [];

    parsed.forEach((scene) => {
      const sNum = scene.scene_number;
      const existing = sceneImages[sNum] || sceneImages[String(sNum)] || sceneImages[Number(sNum)];
      const totalReq = Array.isArray(scene.images) && scene.images.length > 0
        ? scene.images.length
        : (Number(scene.number_of_images) || 1);

      const existingList = Array.isArray(existing?.images) && existing.images.length > 0
        ? existing.images
        : (existing?.url ? [{ url: existing.url, key: existing.key, name: existing.name }] : []);

      const loadedCount = existingList.filter((img) => Boolean(img?.url)).length;

      // If missing one or more frames, include this scene in the generation payload
      if (loadedCount < totalReq) {
        const sceneClone = { ...scene };
        if (Array.isArray(scene.images) && scene.images.length > 0) {
          sceneClone.images = scene.images.map((imgDef, idx) => {
            const frameNum = imgDef.image_number ? Number(imgDef.image_number) : (idx + 1);
            const foundExisting = existingList.find((ex) => getImageIndex(ex, sNum) === frameNum);
            return {
              ...imgDef,
              hasImage: Boolean(foundExisting?.url),
              existingImageUrl: foundExisting?.url || "",
            };
          });
        } else {
          sceneClone.hasImage = Boolean(existing?.url);
          sceneClone.existingImageUrl = existing?.url || "";
        }
        scenesToGenerate.push(sceneClone);
      }
    });

    if (scenesToGenerate.length === 0) {
      toast("All scene images have already been generated.", {
        icon: "✨",
        style: {
          background: "#f0fdf4",
          color: "#166534",
          border: "1px solid #bbf7d0",
        },
      });
      return;
    }

    setIsGeneratingAllImages(true);
    toast(`Generating images for ${scenesToGenerate.length} remaining scene(s)...`, {
      icon: "🎨",
    });

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenes: scenesToGenerate,
          width: isShort ? 768 : 1376,
          height: isShort ? 1376 : 768,
        }),
      });

      const data = await res.json();
      if (res.ok && Array.isArray(data.results)) {
        let successCount = 0;
        setSceneImages((prev) => {
          const next = { ...prev };
          data.results.forEach((r) => {
            if (r.success && r.imageUrl) {
              successCount++;
              const sNum = r.sceneIndex;
              const fNum = r.imageIndex || 1;
              const current = next[sNum] || {
                url: r.imageUrl,
                key: r.key,
                name: r.name || `Scene ${sNum} Image`,
                endpointUsed: r.endpointUsed,
                images: [],
              };
              let frameList = Array.isArray(current.images) ? [...current.images] : [];
              const newImg = {
                url: r.imageUrl,
                key: r.key,
                name: r.name || `Scene ${sNum} Image ${fNum}`,
                endpointUsed: r.endpointUsed,
                imageIndex: fNum,
              };

              const existingIdx = frameList.findIndex(
                (item, idx) => getImageIndex(item, sNum) === fNum || item.imageIndex === fNum || (fNum === 1 && idx === 0 && frameList.length <= 1)
              );
              if (existingIdx >= 0) {
                frameList[existingIdx] = newImg;
              } else {
                frameList.push(newImg);
              }

              frameList = sortSceneImages(frameList, sNum);

              next[sNum] = {
                ...current,
                url: frameList[0]?.url || r.imageUrl,
                key: frameList[0]?.key || r.key,
                name: frameList[0]?.name || r.name,
                endpointUsed: r.endpointUsed,
                images: frameList,
              };
            }
          });
          return next;
        });
        toast.success(`Generated ${successCount} image frame(s) successfully!`);
      } else {
        toast.error(data.error || "Failed to generate all images.");
      }
    } catch (err) {
      console.error("Error generating remaining images:", err);
      toast.error("Error generating images: " + err.message);
    } finally {
      setIsGeneratingAllImages(false);
    }
  }

  // Image Pool Assignment Handler
  async function handleAssignFromPool(targetSceneIndex = null, targetImageIndex = 1) {
    setIsAssigningFromPool(true);
    toast(
      targetSceneIndex !== null
        ? `Rolling image from pool for Scene ${targetSceneIndex}...`
        : "Assigning random visuals from channel image pool...",
      { icon: "🎲" }
    );

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/assign-from-pool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneIndex: targetSceneIndex,
          imageIndex: targetImageIndex,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to assign images from pool");
      }

      if (targetSceneIndex !== null) {
        // Update single scene frame
        setSceneImages((prev) => {
          const next = { ...prev };
          const sNum = targetSceneIndex;
          const current = next[sNum] || {
            url: data.assignedUrl,
            key: data.assignedKey,
            name: `Scene ${sNum} Image`,
            images: [],
          };
          let frameList = Array.isArray(current.images) ? [...current.images] : [];
          const newImg = {
            url: data.assignedUrl,
            key: data.assignedKey,
            name: `Scene ${sNum} Image ${targetImageIndex}`,
            imageIndex: targetImageIndex,
          };
          const existingIdx = frameList.findIndex(
            (item, idx) => getImageIndex(item, sNum) === targetImageIndex || item.imageIndex === targetImageIndex || (targetImageIndex === 1 && idx === 0 && frameList.length <= 1)
          );
          if (existingIdx >= 0) {
            frameList[existingIdx] = newImg;
          } else {
            frameList.push(newImg);
          }
          frameList = sortSceneImages(frameList, sNum);
          next[sNum] = {
            ...current,
            url: frameList[0]?.url || data.assignedUrl,
            key: frameList[0]?.key || data.assignedKey,
            images: frameList,
          };
          return next;
        });
        toast.success(`Scene ${targetSceneIndex} visual updated from pool!`);
      } else {
        // Bulk update all scenes
        if (data.sceneImages) {
          setSceneImages(data.sceneImages);
        }
        toast.success(`Assigned ${data.assignedCount} visual(s) from the ${data.poolType === "shorts" ? "Shorts (9:16)" : "Longform (16:9)"} pool!`);
      }
    } catch (err) {
      console.error("Error assigning from pool:", err);
      toast.error(err.message || "Failed to assign images from pool");
    } finally {
      setIsAssigningFromPool(false);
    }
  }

  // SceneFrames (Video) Handlers
  async function handleUploadSceneVideo(sceneNum, file) {
    if (!file) return;
    try {
      const result = await uploadFileToR2(file, "video", sceneNum);
      setSceneVideos((prev) => ({
        ...prev,
        [sceneNum]: {
          url: result.publicUrl,
          key: result.key,
          name: file.name,
        },
      }));
      toast.success(`Scene ${sceneNum} video uploaded.`);
    } catch {
      const url = URL.createObjectURL(file);
      setSceneVideos((prev) => ({
        ...prev,
        [sceneNum]: {
          url,
          name: file.name,
        },
      }));
    }
  }

  function handleDeleteSceneVideo(sceneNum) {
    requestDelete({
      title: `Delete Scene ${sceneNum} Video`,
      description: `Are you sure you want to delete the video clip for Scene ${sceneNum}?`,
      confirmLabel: "Delete Video",
      onConfirm: async () => {
        const videoData = sceneVideos[sceneNum] || sceneVideos[String(sceneNum)] || sceneVideos[Number(sceneNum)];
        if (videoData?.key || videoData?.url) {
          try {
            await fetch("/api/storage/delete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                key: videoData?.key,
                url: videoData?.url,
                channelSlug,
                topicSlug,
                assetType: "video",
                sceneIndex: sceneNum,
              }),
            });
          } catch (err) {
            console.warn("Could not delete video file from R2:", err);
          }
        }
        setSceneVideos((prev) => {
          const next = { ...prev };
          delete next[sceneNum];
          delete next[String(sceneNum)];
          delete next[Number(sceneNum)];
          return next;
        });
        toast.success(`Scene ${sceneNum} video deleted.`);
      },
    });
  }

  function handleDeleteMultipleSceneVideos(sceneNumbers = []) {
    if (!sceneNumbers || sceneNumbers.length === 0) return;
    const count = sceneNumbers.length;

    requestDelete({
      title: `Delete ${count} Scene Video${count > 1 ? "s" : ""}`,
      description: `Are you sure you want to delete the video clips for ${count} selected scene${count > 1 ? "s" : ""}? This will permanently remove the video files from Cloudflare R2 and the database.`,
      confirmLabel: `Delete ${count} Video${count > 1 ? "s" : ""}`,
      onConfirm: async () => {
        const deletePromises = sceneNumbers.map(async (sNum) => {
          const videoData = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
          if (videoData?.key || videoData?.url) {
            try {
              await fetch("/api/storage/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  key: videoData?.key,
                  url: videoData?.url,
                  channelSlug,
                  topicSlug,
                  assetType: "video",
                  sceneIndex: sNum,
                }),
              });
            } catch (err) {
              console.warn(`Could not delete video for scene ${sNum}:`, err);
            }
          }
        });

        await Promise.all(deletePromises);

        setSceneVideos((prev) => {
          const next = { ...prev };
          sceneNumbers.forEach((sNum) => {
            delete next[sNum];
            delete next[String(sNum)];
            delete next[Number(sNum)];
          });
          return next;
        });

        toast.success(`Deleted ${count} scene video${count > 1 ? "s" : ""}.`);
      },
    });
  }

  async function handleGenerateSceneVideo(sceneNum) {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }
    const scene = parsed.find((s) => Number(s.scene_number) === Number(sceneNum));
    const imgData = sceneImages[sceneNum] || sceneImages[String(sceneNum)] || sceneImages[Number(sceneNum)];
    const audioData = sceneAudios[sceneNum] || sceneAudios[String(sceneNum)] || sceneAudios[Number(sceneNum)];

    if (!imgData?.url || !audioData?.url) {
      toast.error(`Scene ${sceneNum} requires both an image and voice audio to render video.`);
      return;
    }

    setGeneratingSceneVideos((prev) => ({ ...prev, [sceneNum]: true }));
    toast(`Rendering Scene ${sceneNum} video clip via Trigger.dev...`, { icon: "🎬" });

    try {
      const allUrls = Array.isArray(imgData?.images) && imgData.images.length > 0
        ? imgData.images.map((img) => (typeof img === "string" ? img : img.url)).filter(Boolean)
        : [imgData.url];

      const allPrompts = Array.isArray(imgData?.images) && imgData.images.length > 0
        ? imgData.images.map((img) => (typeof img === "object" ? (img.prompt || img.description || "") : "")).filter(Boolean)
        : (Array.isArray(scene?.images) ? scene.images.map((img) => (typeof img === "object" ? (img.prompt || img.description || "") : "")).filter(Boolean) : []);

      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-scene-frames`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneIndex: sceneNum,
          imageUrl: allUrls[0] || imgData.url,
          imageUrls: allUrls,
          imagePrompts: allPrompts,
          audioText: scene?.narration || scene?.audio_text || scene?.text || "",
          audioUrl: audioData.url,
          kenBurns: scene?.ken_burns || { direction: "zoom-in", intensity: 0.10 },
          transition: scene?.transition || "fade",
          isShort,
          width: isShort ? 1080 : 1376,
          height: isShort ? 1920 : 768,
        }),
      });

      const data = await res.json();
      if (res.ok && data.videoUrl) {
        setSceneVideos((prev) => ({
          ...prev,
          [sceneNum]: {
            url: data.videoUrl,
            key: data.key,
            name: `Scene ${sceneNum} Video`,
            duration: data.duration,
          },
        }));
        toast.success(`Scene ${sceneNum} video rendered successfully!`);
      } else {
        toast.error(data.error || `Failed to render video for Scene ${sceneNum}.`);
      }
    } catch (err) {
      console.error(`Error rendering Scene ${sceneNum} video:`, err);
      toast.error("Error rendering video: " + err.message);
    } finally {
      setGeneratingSceneVideos((prev) => ({ ...prev, [sceneNum]: false }));
    }
  }

  async function handleGenerateAllVideos() {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }

    if (!parsed || parsed.length === 0) {
      toast.error("No scenes defined in this topic.");
      return;
    }

    // Filter to only scenes that have BOTH image and audio, and do NOT have video yet
    const scenesToRender = parsed.filter((scene) => {
      const sNum = scene.scene_number;
      const existing = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
      if (existing?.url) return false;
      const img = sceneImages[sNum] || sceneImages[String(sNum)] || sceneImages[Number(sNum)];
      const aud = sceneAudios[sNum] || sceneAudios[String(sNum)] || sceneAudios[Number(sNum)];
      return !!img?.url && !!aud?.url;
    });

    if (scenesToRender.length === 0) {
      const unrenderedScenes = parsed.filter((scene) => {
        const sNum = scene.scene_number;
        const existing = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
        return !existing?.url;
      });

      if (unrenderedScenes.length > 0) {
        toast.error(
          `Cannot render: ${unrenderedScenes.length} remaining scene(s) are missing either an image or audio narration.`
        );
      } else {
        toast("All scene videos have already been rendered.", {
          icon: "✨",
          style: {
            background: "#f0fdf4",
            color: "#166534",
            border: "1px solid #bbf7d0",
          },
        });
      }
      return;
    }

    setIsGeneratingAllVideos(true);
    toast(`Rendering videos for ${scenesToRender.length} eligible scene(s)...`, { icon: "🎬" });

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/generate-scene-frames`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenes: scenesToRender,
          sceneImages,
          sceneAudios,
          isShort,
          width: isShort ? 1080 : 1376,
          height: isShort ? 1920 : 768,
        }),
      });

      const data = await res.json();
      if (res.ok && Array.isArray(data.videos)) {
        let successCount = 0;
        setSceneVideos((prev) => {
          const next = { ...prev };
          data.videos.forEach((v) => {
            if (v.success && v.videoUrl) {
              successCount++;
              next[v.sceneIndex] = {
                url: v.videoUrl,
                key: v.key,
                name: `Scene ${v.sceneIndex} Video`,
                duration: v.duration,
              };
            }
          });
          return next;
        });
        toast.success(`Rendered ${successCount} scene video(s) successfully!`);
      } else {
        toast.error(data.error || "Failed to render scene videos.");
      }
    } catch (err) {
      console.error("Error rendering remaining scene videos:", err);
      toast.error("Error rendering videos: " + err.message);
    } finally {
      setIsGeneratingAllVideos(false);
    }
  }

  // Modal Video Handlers (Testing)
  async function handleGenerateSceneVideoModal(sceneNum, options = {}) {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }
    const scene = parsed.find((s) => Number(s.scene_number) === Number(sceneNum));
    const imgData = sceneImages[sceneNum] || sceneImages[String(sceneNum)] || sceneImages[Number(sceneNum)];
    const audioData = sceneAudios[sceneNum] || sceneAudios[String(sceneNum)] || sceneAudios[Number(sceneNum)];

    if (!imgData?.url || !audioData?.url) {
      toast.error(`Scene ${sceneNum} requires both an image and voice audio to render video on Modal.`);
      return;
    }

    setGeneratingSceneVideosModal((prev) => ({ ...prev, [sceneNum]: true }));
    toast(`[Modal Test] Rendering Scene ${sceneNum} video clip via Modal GPU...`, { icon: "⚡" });

    try {
      const allUrls = Array.isArray(imgData?.images) && imgData.images.length > 0
        ? imgData.images.map((img) => (typeof img === "string" ? img : img.url)).filter(Boolean)
        : [imgData.url];

      const allPrompts = Array.isArray(imgData?.images) && imgData.images.length > 0
        ? imgData.images.map((img) => (typeof img === "object" ? (img.prompt || img.description || "") : "")).filter(Boolean)
        : (Array.isArray(scene?.images) ? scene.images.map((img) => (typeof img === "object" ? (img.prompt || img.description || "") : "")).filter(Boolean) : []);

      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/test-modal-scene-render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneIndex: sceneNum,
          imageUrl: allUrls[0] || imgData.url,
          imageUrls: allUrls,
          imagePrompts: allPrompts,
          audioText: scene?.narration || scene?.audio_text || scene?.text || "",
          audioUrl: audioData.url,
          kenBurns: scene?.ken_burns || { direction: "zoom-in", intensity: 0.15 },
          transition: scene?.transition || "fade",
          burnSubtitles: options.burnSubtitles !== undefined ? options.burnSubtitles : resolvedSubtitlesEnabled,
          subtitleStyle: options.subtitleStyle || topicData?.channelSubtitleStyle || "yellow_highlight",
          isShort,
          width: isShort ? 1080 : 1376,
          height: isShort ? 1920 : 768,
        }),
      });

      const data = await res.json();
      const outputVideo = data.videoUrl ? data : (Array.isArray(data.videos) && data.videos[0]) ? data.videos[0] : null;

      if (res.ok && outputVideo?.videoUrl) {
        setSceneVideos((prev) => ({
          ...prev,
          [sceneNum]: {
            url: outputVideo.videoUrl || outputVideo.publicUrl,
            key: outputVideo.key,
            name: outputVideo.fileName || `Scene ${sceneNum} Video`,
            duration: outputVideo.duration,
          },
        }));
        toast.success(`[Modal Test] Scene ${sceneNum} video rendered successfully on Modal!`);
      } else {
        toast.error(data.error || `Failed to render Scene ${sceneNum} on Modal.`);
      }
    } catch (err) {
      console.error(`[Modal Test] Error rendering Scene ${sceneNum}:`, err);
      toast.error("[Modal Test] Error: " + err.message);
    } finally {
      setGeneratingSceneVideosModal((prev) => ({ ...prev, [sceneNum]: false }));
    }
  }

  async function handleGenerateAllVideosModal(options = {}) {
    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }

    if (!parsed || parsed.length === 0) {
      toast.error("No scenes defined in this topic.");
      return;
    }

    // Filter to only scenes that have BOTH image and audio, and do NOT have video yet
    const scenesToRender = parsed.filter((scene) => {
      const sNum = scene.scene_number;
      const existing = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
      if (existing?.url) return false;
      const img = sceneImages[sNum] || sceneImages[String(sNum)] || sceneImages[Number(sNum)];
      const aud = sceneAudios[sNum] || sceneAudios[String(sNum)] || sceneAudios[Number(sNum)];
      return !!img?.url && !!aud?.url;
    });

    if (scenesToRender.length === 0) {
      const unrenderedScenes = parsed.filter((scene) => {
        const sNum = scene.scene_number;
        const existing = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
        return !existing?.url;
      });

      if (unrenderedScenes.length > 0) {
        toast.error(
          `Cannot render: ${unrenderedScenes.length} remaining scene(s) are missing either an image or audio narration.`
        );
      } else {
        toast("All scene videos have already been rendered.", {
          icon: "✨",
        });
      }
      return;
    }

    setIsGeneratingAllVideosModal(true);
    toast(`[Modal Test] Dispatching ${scenesToRender.length} scene(s) to Modal GPU renderer...`, { icon: "⚡" });

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/test-modal-scene-render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenes: scenesToRender,
          sceneImages,
          sceneAudios,
          burnSubtitles: options.burnSubtitles !== undefined ? options.burnSubtitles : resolvedSubtitlesEnabled,
          subtitleStyle: options.subtitleStyle || topicData?.channelSubtitleStyle || "yellow_highlight",
          isShort,
          width: isShort ? 1080 : 1376,
          height: isShort ? 1920 : 768,
        }),
      });

      const data = await res.json();
      if (res.ok && Array.isArray(data.videos)) {
        let successCount = 0;
        setSceneVideos((prev) => {
          const next = { ...prev };
          data.videos.forEach((v) => {
            if (v.success && (v.videoUrl || v.publicUrl)) {
              successCount++;
              next[v.sceneIndex] = {
                url: v.videoUrl || v.publicUrl,
                key: v.key,
                name: v.fileName || `Scene ${v.sceneIndex} Video`,
                duration: v.duration,
              };
            }
          });
          return next;
        });
        toast.success(`[Modal Test] Rendered ${successCount} scene video(s) on Modal successfully!`);
      } else {
        toast.error(data.error || "Failed to render scenes on Modal.");
      }
    } catch (err) {
      console.error("[Modal Test] Error rendering scene videos on Modal:", err);
      toast.error("[Modal Test] Error: " + err.message);
    } finally {
      setIsGeneratingAllVideosModal(false);
    }
  }

  // Master Video Handlers
  async function handleUploadMasterVideo(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const result = await uploadFileToR2(file, "completedvideo");
      setCompletedMasterVideo({
        url: result.publicUrl,
        key: result.key,
        name: file.name,
      });
      toast.success("Master video uploaded.");
    } catch {
      const url = URL.createObjectURL(file);
      setCompletedMasterVideo({
        url,
        name: file.name,
      });
    }
  }

  function handleDeleteMasterVideo() {
    requestDelete({
      title: "Delete Master Video Cut",
      description: "Are you sure you want to delete the rendered master video file from this project?",
      confirmLabel: "Delete Master Cut",
      onConfirm: async () => {
        const videoToDelete = completedMasterVideo;
        setCompletedMasterVideo(null);

        try {
          // 1. Delete physical file from Cloudflare R2 & delete topic_assets record
          await fetch("/api/storage/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileKey: videoToDelete?.key || null,
              fileUrl: videoToDelete?.url || null,
              url: videoToDelete?.url || null,
              channelSlug,
              topicSlug,
              assetType: "completedvideo",
            }),
          });

          // 2. Clear master_video_url in topics table in database
          await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              masterVideoUrl: null,
            }),
          });

          toast.success("Master video cut deleted from storage & project.");
        } catch (err) {
          console.error("Error deleting master video:", err);
          toast.error("Failed to delete master video completely.");
        }
      },
    });
  }

  async function handleRenderMasterVideo(options = {}) {
    if (isShort && (options.showShortsTitleOverlay ?? showShortsTitleOverlay) && !shortsOverlayText.trim()) {
      toast.error("Click Edit text to enter your overlay text before merging.");
      return;
    }

    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }

    // Ensure all scene frames are rendered before merging
    if (!parsed || parsed.length === 0) {
      toast.error("No scenes defined in this topic.");
      return;
    }

    const missingScenes = parsed.filter((scene) => {
      const sNum = scene.scene_number;
      const v = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
      return !v?.url;
    });

    if (missingScenes.length > 0) {
      toast.error(
        `Cannot merge: All ${parsed.length} scene frames must be rendered first (${parsed.length - missingScenes.length}/${parsed.length} ready).`
      );
      return;
    }

    // Build scene videos array from current state
    const videosPayload = [];
    parsed.forEach((scene) => {
      const sNum = scene.scene_number;
      const videoData = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
      if (videoData?.url) {
        videosPayload.push({
          scene_number: Number(sNum),
          video_url: videoData.url,
        });
      }
    });

    setIsRenderingMaster(true);
    setRenderProgress(15);
    toast(`Merging ${videosPayload.length} scene frames into master video via Trigger.dev...`, { icon: "🎬" });

    // Progress simulation while background task runs
    const progressTimer = setInterval(() => {
      setRenderProgress((prev) => (prev < 90 ? prev + 5 : prev));
    }, 1500);

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/merge-scene-frames`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneVideos: videosPayload,
          resolution: isShort ? "1080x1920" : "1080p",
          isShort,
          showShortsTitleOverlay: isShort && (options.showShortsTitleOverlay !== undefined ? options.showShortsTitleOverlay : showShortsTitleOverlay),
          shortsOverlayText: shortsOverlayText.trim(),
          topicTitle: topicData?.title || topicTitle,
        }),
      });

      const data = await res.json();
      clearInterval(progressTimer);

      if (res.ok && data.videoUrl) {
        setRenderProgress(100);
        setCompletedMasterVideo({
          url: data.videoUrl,
          key: data.key,
          duration: data.duration,
          name: isShort ? `${topicSlug}-master-shorts.mp4` : `${topicSlug}-master-1080p.mp4`,
        });
        toast.success("Master video merged and saved successfully! 🚀");
      } else {
        toast.error(data.error || "Failed to merge scene frames.");
      }
    } catch (err) {
      clearInterval(progressTimer);
      console.error("Error merging master video:", err);
      toast.error("Error merging master video: " + err.message);
    } finally {
      setIsRenderingMaster(false);
      setTimeout(() => setRenderProgress(0), 1000);
    }
  }

  async function handleMergeMasterVideoModal(options = {}) {
    if (isShort && (options.showShortsTitleOverlay ?? showShortsTitleOverlay) && !shortsOverlayText.trim()) {
      toast.error("Click Edit text to enter your overlay text before merging.");
      return;
    }

    let parsed = [];
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = [];
    }

    // Ensure all scene frames are rendered before merging
    if (!parsed || parsed.length === 0) {
      toast.error("No scenes defined in this topic.");
      return;
    }

    const missingScenes = parsed.filter((scene) => {
      const sNum = scene.scene_number;
      const v = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
      return !v?.url;
    });

    if (missingScenes.length > 0) {
      toast.error(
        `Cannot merge: All ${parsed.length} scene frames must be rendered first (${parsed.length - missingScenes.length}/${parsed.length} ready).`
      );
      return;
    }

    // Build scene videos array from current state
    const videosPayload = [];
    parsed.forEach((scene) => {
      const sNum = scene.scene_number;
      const videoData = sceneVideos[sNum] || sceneVideos[String(sNum)] || sceneVideos[Number(sNum)];
      if (videoData?.url) {
        videosPayload.push({
          scene_number: Number(sNum),
          video_url: videoData.url,
          video_key: videoData.key || "",
        });
      }
    });

    setIsMergingMasterModal(true);
    toast(`[Modal Merger] Merging ${videosPayload.length} scene frames into master video via Modal service...`, { icon: "⚡" });

    try {
      const res = await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}/merge-scene-frames`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneVideos: videosPayload,
          resolution: isShort ? "1080x1920" : "1080p",
          isShort,
          useModal: true,
          showShortsTitleOverlay: isShort && (options.showShortsTitleOverlay !== undefined ? options.showShortsTitleOverlay : showShortsTitleOverlay),
          shortsOverlayText: shortsOverlayText.trim(),
          topicTitle: topicData?.title || topicTitle,
        }),
      });

      const data = await res.json();

      if (res.ok && data.videoUrl) {
        setCompletedMasterVideo({
          url: data.videoUrl,
          key: data.key,
          duration: data.duration,
          name: isShort ? `${topicSlug}-master-shorts.mp4` : `${topicSlug}-master-1080p.mp4`,
        });
        toast.success("[Modal Merger] Master video merged and saved successfully! ⚡🚀");
      } else {
        toast.error(data.error || "Failed to merge scene frames on Modal.");
      }
    } catch (err) {
      console.error("[Modal Merger] Error merging master video on Modal:", err);
      toast.error("[Modal Merger] Error merging master video: " + err.message);
    } finally {
      setIsMergingMasterModal(false);
    }
  }

  // Save full topic studio state to Neon Database
  async function handleSaveStudioState() {
    setSaving(true);
    let parsed = null;
    try {
      parsed = JSON.parse(scenesJson);
    } catch {
      parsed = null;
    }

    const payload = {
      scriptContent,
      scenesJson: parsed,
      thumbnailUrl: thumbnailImage,
      thumbnailPrompt,
      masterVideoUrl: completedMasterVideo?.url || null,
      stage: completedMasterVideo ? "Completed" : "In Progress",
    };

    try {
      await fetch(`/api/channels/${channelSlug}/topics/${topicSlug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn("Could not save to API:", err);
    }

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const tabs = [
    { id: "thumbnail", label: isShort ? "Thumbnail (Optional)" : "Thumbnail", icon: ImageIcon },
    { id: "script", label: "Script", icon: FileText },
    { id: "scenes", label: "Scenes (JSON)", icon: Braces },
    { id: "audio", label: "Audio", icon: Mic },
    { id: "images", label: "Images", icon: Film },
    { id: "scene_frames", label: "Scene Frames", icon: Layers },
    { id: "completed_video", label: "Completed Video", icon: Video },
  ];

  return (
    <div className="space-y-8 animate-card-rise pb-20">
      {/* Top Header & Save Bar */}
      <div>
        <div className="flex items-center gap-2 text-xs text-ink-muted mb-2 flex-wrap">
          <Link
            href="/dashboard"
            className="hover:text-ink transition-colors"
          >
            Channels
          </Link>
          <span>/</span>
          <Link
            href={`/dashboard/channels/${channelSlug}`}
            className="hover:text-ink transition-colors"
          >
            {channelTitle}
          </Link>
          {effectivePillarSlug && (
            <>
              <span>/</span>
              <Link
                href={`/dashboard/channels/${channelSlug}/content_pillar/${effectivePillarSlug}`}
                className="hover:text-ink transition-colors font-medium text-ink/80"
              >
                {effectivePillarName}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-ink font-semibold">{topicTitle}</span>
        </div>

        <Link
          href={backUrl}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink transition-colors mb-3"
        >
          <ArrowLeft size={14} /> {backLabel}
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              {isShort ? (
                <span className="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-rose-500/10 text-rose-600 border border-rose-500/20 flex items-center gap-1">
                  <Smartphone size={11} /> 9:16 Short Studio
                </span>
              ) : (
                <span className="px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider bg-signal/10 text-signal border border-signal/20">
                  Topic Production Studio
                </span>
              )}
              <span className="text-xs font-mono text-ink-muted">/{topicSlug}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink tracking-tight">
              {topicTitle}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-1">
              End-to-end documentary generation desk: Thumbnail, Script, Structured Scenes, Voiceover Audio, Scene Frames, and Master Video.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveStudioState}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-signal hover:bg-signal-hover disabled:opacity-60 text-white text-xs font-semibold shadow-xs shadow-signal/20 transition-all cursor-pointer"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : saved ? <Check size={15} /> : <Save size={15} />}
              <span>{saving ? "Saving..." : saved ? "State Saved" : "Save Studio State"}</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <section className="p-12 border border-line bg-paper-card text-center space-y-3 rounded-xl">
          <Loader2 size={24} className="animate-spin text-signal mx-auto" />
          <p className="text-xs text-ink-muted">Loading topic production desk from database...</p>
        </section>
      ) : (
        <>
          {/* Main Studio Navigation Tabs */}
          <div className="flex items-center gap-1 border-b border-line overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "border-signal text-signal bg-signal/5"
                      : "border-transparent text-ink-muted hover:text-ink hover:bg-ink/[0.02]"
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: THUMBNAIL */}
          {activeTab === "thumbnail" && (
            <ThumbnailTab
              topicTitle={topicTitle}
              thumbnailPrompt={thumbnailPrompt}
              setThumbnailPrompt={setThumbnailPrompt}
              thumbnailConcepts={thumbnailConcepts}
              selectedConceptId={selectedConceptId}
              onSelectConcept={handleSelectConcept}
              isEditingThumbPrompt={isEditingThumbPrompt}
              setIsEditingThumbPrompt={setIsEditingThumbPrompt}
              thumbPromptNotice={thumbPromptNotice}
              triggerThumbPromptNotice={triggerThumbPromptNotice}
              isGeneratingThumbPrompt={isGeneratingThumbPrompt}
              handleGenerateThumbPrompt={handleGenerateThumbPrompt}
              thumbnailImage={thumbnailImage}
              isGeneratingThumbnail={isGeneratingThumbnail}
              isUploadingThumbnail={isUploadingThumbnail}
              handleClearThumbPrompt={handleClearThumbPrompt}
              handleUpdateThumbPrompt={handleUpdateThumbPrompt}
              handleThumbnailUpload={handleThumbnailUpload}
              handleClearThumbnail={handleClearThumbnail}
              handleGenerateThumbnail={handleGenerateThumbnail}
              isShort={isShort}
            />
          )}

          {/* TAB 2: SCRIPT */}
          {activeTab === "script" && (
            <ScriptTab
              topicTitle={topicTitle}
              topicData={topicData}
              channelName={channelTitle}
              scriptContent={scriptContent}
              setScriptContent={setScriptContent}
              isEditingScript={isEditingScript}
              setIsEditingScript={setIsEditingScript}
              scriptNotice={scriptNotice}
              triggerScriptNotice={triggerScriptNotice}
              isGeneratingScript={isGeneratingScript}
              isUpdatingScript={isUpdatingScript}
              handleClearScript={handleClearScript}
              handleUpdateScript={handleUpdateScript}
              handleGenerateScript={handleGenerateScript}
              isShort={isShort}
            />
          )}

          {/* TAB 3: SCENES (JSON) */}
          {activeTab === "scenes" && (
            <ScenesTab
              topicData={topicData}
              channelName={channelTitle}
              scriptContent={scriptContent}
              scenesJson={scenesJson}
              setScenesJson={setScenesJson}
              isEditingScenes={isEditingScenes}
              setIsEditingScenes={setIsEditingScenes}
              scenesNotice={scenesNotice}
              triggerScenesNotice={triggerScenesNotice}
              jsonError={jsonError}
              setJsonError={setJsonError}
              isGeneratingScenes={isGeneratingScenes}
              isUpdatingScenes={isUpdatingScenes}
              handleClearScenes={handleClearScenes}
              handleUpdateScenes={handleUpdateScenes}
              handleGenerateScenes={handleGenerateScenes}
              isShort={isShort}
            />
          )}

          {/* TAB 4: AUDIO */}
          {activeTab === "audio" && (
            <AudioTab
              scenesJson={scenesJson}
              sceneAudios={sceneAudios}
              selectedVoice={selectedVoice}
              setSelectedVoice={setSelectedVoice}
              audioSpeed={audioSpeed}
              setAudioSpeed={setAudioSpeed}
              ttsModel={ttsModel}
              setTtsModel={setTtsModel}
              audioTheme={audioTheme}
              bgMusic={bgMusic}
              setBgMusic={setBgMusic}
              isGeneratingAllAudios={isGeneratingAllAudios}
              generatingSceneAudios={generatingSceneAudios}
              handleUploadSceneAudio={handleUploadSceneAudio}
              handleDeleteSceneAudio={handleDeleteSceneAudio}
              handleDeleteMultipleSceneAudios={handleDeleteMultipleSceneAudios}
              handleGenerateSceneAudio={handleGenerateSceneAudio}
              handleGenerateAllAudios={handleGenerateAllAudios}
              isShort={isShort}
            />
          )}

          {/* TAB 5: IMAGES */}
          {activeTab === "images" && (
            <ImagesTab
              scenesJson={scenesJson}
              setScenesJson={setScenesJson}
              sceneImages={sceneImages}
              isGeneratingAllImages={isGeneratingAllImages}
              generatingSceneImages={generatingSceneImages}
              isExtractingZip={isExtractingZip}
              handleUploadSceneImage={handleUploadSceneImage}
              handleUploadZipImages={handleUploadZipImages}
              handleDeleteSceneImage={handleDeleteSceneImage}
              handleDeleteMultipleSceneImages={handleDeleteMultipleSceneImages}
              handleGenerateSceneImage={handleGenerateSceneImage}
              handleGenerateAllImages={handleGenerateAllImages}
              handleAssignFromPool={handleAssignFromPool}
              isAssigningFromPool={isAssigningFromPool}
              isShort={isShort}
              channelSlug={channelSlug}
              topicSlug={topicSlug}
              setSceneImages={setSceneImages}
            />
          )}

          {/* TAB 6: SCENE FRAMES */}
          {activeTab === "scene_frames" && (
            <SceneFramesTab
              scenesJson={scenesJson}
              sceneVideos={sceneVideos}
              sceneImages={sceneImages}
              sceneAudios={sceneAudios}
              isGeneratingAllVideos={isGeneratingAllVideos}
              generatingSceneVideos={generatingSceneVideos}
              isGeneratingAllVideosModal={isGeneratingAllVideosModal}
              generatingSceneVideosModal={generatingSceneVideosModal}
              handleUploadSceneVideo={handleUploadSceneVideo}
              handleDeleteSceneVideo={handleDeleteSceneVideo}
              handleDeleteMultipleSceneVideos={handleDeleteMultipleSceneVideos}
              handleGenerateSceneVideo={handleGenerateSceneVideo}
              handleGenerateAllVideos={handleGenerateAllVideos}
              handleGenerateSceneVideoModal={handleGenerateSceneVideoModal}
              handleGenerateAllVideosModal={handleGenerateAllVideosModal}
              isShort={isShort}
              channelSlug={channelSlug}
              channelSubtitlesEnabled={resolvedSubtitlesEnabled}
              channelSubtitleStyle={topicData?.channelSubtitleStyle || "yellow_highlight"}
            />
          )}

          {/* TAB 7: COMPLETED MASTER VIDEO */}
          {activeTab === "completed_video" && (
            <CompletedVideoTab
              topicTitle={topicTitle}
              topicSlug={topicSlug}
              channelSlug={channelSlug}
              channelName={channelTitle}
              postershiveApi={postershiveApi}
              youtubeUploadDefaults={topicData?.channelUploadDefaults || {}}
              scriptContent={scriptContent}
              storyDescription={storyDescription}
              setStoryDescription={setStoryDescription}
              scenesJson={scenesJson}
              sceneVideos={sceneVideos}
              sceneImages={sceneImages}
              sceneAudios={sceneAudios}
              thumbnailImage={thumbnailImage}
              completedMasterVideo={completedMasterVideo}
              setCompletedMasterVideo={setCompletedMasterVideo}
              isRenderingMaster={isRenderingMaster}
              isMergingMasterModal={isMergingMasterModal}
              renderProgress={renderProgress}
              handleUploadMasterVideo={handleUploadMasterVideo}
              handleDeleteMasterVideo={handleDeleteMasterVideo}
              handleRenderMasterVideo={handleRenderMasterVideo}
              handleMergeMasterVideoModal={handleMergeMasterVideoModal}
              youtubeVideoId={youtubeVideoId}
              youtubeUrl={youtubeUrl}
              youtubePublishedAt={youtubePublishedAt}
              youtubeAnaellaPostId={youtubeAnaellaPostId}
              youtubeStatus={youtubeStatus}
              tiktokPublishId={tiktokPublishId}
              tiktokPublishedAt={tiktokPublishedAt}
              publishedPlatforms={publishedPlatforms}
              channelTags={topicData?.channelTags || ""}
              isShort={isShort}
              shortsOverlayText={shortsOverlayText}
              setShortsOverlayText={setShortsOverlayText}
              showShortsTitleOverlay={showShortsTitleOverlay}
              setShowShortsTitleOverlay={setShowShortsTitleOverlay}
              onYoutubePublished={({ youtubeVideoId, youtubeUrl, youtubePublishedAt, youtubeAnaellaPostId, youtubeStatus }) => {
                if (youtubeVideoId) setYoutubeVideoId(youtubeVideoId);
                if (youtubeUrl) setYoutubeUrl(youtubeUrl);
                if (youtubePublishedAt) setYoutubePublishedAt(youtubePublishedAt);
                setYoutubeAnaellaPostId(youtubeAnaellaPostId || null);
                setYoutubeStatus(youtubeStatus || null);
              }}
              onPlatformsPublished={(data) => {
                if (data.youtubeVideoId) setYoutubeVideoId(data.youtubeVideoId);
                if (data.youtubeUrl) setYoutubeUrl(data.youtubeUrl);
                if (data.youtubePublishedAt) setYoutubePublishedAt(data.youtubePublishedAt);
                if ("youtubeAnaellaPostId" in data) setYoutubeAnaellaPostId(data.youtubeAnaellaPostId);
                if ("youtubeStatus" in data) setYoutubeStatus(data.youtubeStatus);
                if (data.tiktokPublishId) setTiktokPublishId(data.tiktokPublishId);
                if (data.tiktokPublishedAt) setTiktokPublishedAt(data.tiktokPublishedAt);
                if (data.publishedPlatforms) setPublishedPlatforms(data.publishedPlatforms);
              }}
            />
          )}
        </>
      )}

      {/* Global Studio Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={deleteModalState.isOpen}
        title={deleteModalState.title}
        description={deleteModalState.description}
        confirmLabel={deleteModalState.confirmLabel}
        onConfirm={deleteModalState.onConfirm}
        onCancel={cancelDelete}
      />
    </div>
  );
}
