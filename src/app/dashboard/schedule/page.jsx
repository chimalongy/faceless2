"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Film,
  GripVertical,
  Loader2,
  RefreshCw,
  ExternalLink,
  X,
  Youtube,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCalendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    return day;
  });
}

function formatMonth(date) {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function formatEventTime(date) {
  return new Date(date).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getStatusLabel(status) {
  if (!status) return "Ready to schedule";
  if (status === "scheduled") return "Scheduled";
  if (status === "processing") return "Processing";
  if (["published", "posted", "live"].includes(status)) return "Posted";
  if (status === "partial") return "Partial";
  if (status === "cancelled") return "Cancelled";
  if (status === "failed") return "Failed";
  return "Status unavailable";
}

function getStatusClasses(status) {
  if (!status) return "border-line bg-paper-deep text-ink-muted";
  if (["published", "posted", "live"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["failed", "partial", "cancelled"].includes(status)) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (status === "processing") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-red-200 bg-red-50 text-red-700";
}

export default function SchedulePage() {
  const [mounted, setMounted] = useState(false);
  const [channels, setChannels] = useState([]);
  const [channelSlug, setChannelSlug] = useState("");
  const [videos, setVideos] = useState([]);
  const [scheduled, setScheduled] = useState([]);
  const [posted, setPosted] = useState([]);
  const [failed, setFailed] = useState([]);
  const [payloadTopic, setPayloadTopic] = useState(null);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [publishTime, setPublishTime] = useState("10:00");
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [schedulingTopicId, setSchedulingTopicId] = useState(null);
  const [draggedTopicId, setDraggedTopicId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusWarning, setStatusWarning] = useState("");

  const calendarDays = useMemo(() => getCalendarDays(month), [month]);
  const scheduledByDay = useMemo(() => {
    const events = new Map();
    for (const topic of scheduled) {
      const key = dateKey(new Date(topic.youtubeScheduledAt));
      events.set(key, [...(events.get(key) || []), topic]);
    }
    return events;
  }, [scheduled]);
  const postedByDay = useMemo(() => {
    const events = new Map();
    for (const topic of posted) {
      if (!topic.youtubePublishedAt) continue;
      const key = dateKey(new Date(topic.youtubePublishedAt));
      events.set(key, [...(events.get(key) || []), topic]);
    }
    return events;
  }, [posted]);
  const failedByDay = useMemo(() => {
    const events = new Map();
    for (const topic of failed) {
      const eventDate = topic.youtubeScheduledAt || topic.youtubePublishedAt;
      if (!eventDate) continue;
      const key = dateKey(new Date(eventDate));
      events.set(key, [...(events.get(key) || []), topic]);
    }
    return events;
  }, [failed]);

  useEffect(() => {
    let active = true;
    async function loadChannels() {
      setLoadingChannels(true);
      setError("");
      try {
        const response = await fetch("/api/channels");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load channels.");
        if (!active) return;
        const availableChannels = Array.isArray(data.channels) ? data.channels : [];
        setChannels(availableChannels);
        if (availableChannels.length > 0) setChannelSlug(availableChannels[0].slug);
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load channels.");
      } finally {
        if (active) setLoadingChannels(false);
      }
    }
    loadChannels();
    return () => {
      active = false;
    };
  }, []);

  async function loadSchedule(slug = channelSlug) {
    if (!slug) {
      setVideos([]);
      setScheduled([]);
      setPosted([]);
      setFailed([]);
      setStatusWarning("");
      return;
    }
    setLoadingSchedule(true);
    setError("");
    setStatusWarning("");
    try {
      const response = await fetch(`/api/channels/${encodeURIComponent(slug)}/schedule`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load scheduled videos.");
      setVideos(Array.isArray(data.videos) ? data.videos : []);
      setScheduled(Array.isArray(data.scheduled) ? data.scheduled : []);
      setPosted(Array.isArray(data.posted) ? data.posted : []);
      setFailed(Array.isArray(data.failed) ? data.failed : []);
      setStatusWarning(data.statusRefreshWarning || "");
    } catch (loadError) {
      setError(loadError.message || "Could not load scheduled videos.");
    } finally {
      setLoadingSchedule(false);
    }
  }

  useEffect(() => {
    if (channelSlug) loadSchedule(channelSlug);
  }, [channelSlug]);

  async function repostVideo(topic) {
    if (!channelSlug || schedulingTopicId) return;
    setSchedulingTopicId(topic.topicId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/channels/${encodeURIComponent(channelSlug)}/topics/${encodeURIComponent(topic.slug)}/publish-youtube`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platforms: ["youtube"],
            title: topic.title,
            description: topic.storyDescription,
            privacyStatus: "public",
            youtubeUploadPrivate: false,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || data.error || data.success === false) {
        throw new Error(data.error || data.message || "Could not repost this video.");
      }
      setNotice(`Reposted "${topic.title}" successfully.`);
      setPayloadTopic(null);
      await loadSchedule(channelSlug);
    } catch (repostError) {
      setError(repostError.message || "Could not repost this video.");
    } finally {
      setSchedulingTopicId(null);
    }
  }

  async function scheduleVideo(topic, dayKey) {
    if (!channelSlug || schedulingTopicId) return;
    const [year, monthNumber, day] = dayKey.split("-").map(Number);
    const [hours, minutes] = publishTime.split(":").map(Number);
    const scheduledDate = new Date(year, monthNumber - 1, day, hours, minutes);
    if (scheduledDate.getTime() < Date.now() + 5 * 60 * 1000) {
      setError("Choose a date and time at least 5 minutes in the future.");
      return;
    }

    setSchedulingTopicId(topic.topicId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/channels/${encodeURIComponent(channelSlug)}/topics/${encodeURIComponent(topic.slug)}/publish-youtube`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platforms: ["youtube"],
            title: topic.title,
            description: topic.storyDescription,
            scheduledAt: scheduledDate.toISOString(),
            privacyStatus: "public",
            youtubeUploadPrivate: false,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || data.error || data.success === false) {
        throw new Error(data.error || data.message || "Could not schedule this video.");
      }
      setNotice(`Scheduled "${topic.title}" for ${scheduledDate.toLocaleString()}.`);
      await loadSchedule(channelSlug);
    } catch (scheduleError) {
      setError(scheduleError.message || "Could not schedule this video.");
    } finally {
      setSchedulingTopicId(null);
      setDraggedTopicId(null);
    }
  }

  function handleDrop(event, dayKey) {
    event.preventDefault();
    const topicId = Number(event.dataTransfer.getData("text/plain")) || draggedTopicId;
    const topic = videos.find((video) => video.topicId === topicId);
    if (topic) scheduleVideo(topic, dayKey);
    setDraggedTopicId(null);
  }

  const selectedChannel = channels.find((channel) => channel.slug === channelSlug);
  const todayKey = dateKey(new Date());
  const payloadTopicPayloads =
    payloadTopic?.publishedPlatforms?.posthivePayloads ||
    payloadTopic?.publishedPlatforms?.payloads ||
    null;
  const payloadTopicStatusLabel = payloadTopic ? getStatusLabel(payloadTopic.youtubeStatus) : "";

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="space-y-6 animate-card-rise">
      <section className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-signal">
            <CalendarDays size={18} />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em]">Publishing desk</span>
          </div>
          <h1 className="text-3xl font-display font-semibold tracking-tight text-ink">Video schedule</h1>
          <p className="mt-1 text-sm text-ink-muted">Drag a completed video onto a calendar day to schedule it on YouTube.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-muted">Channel</span>
            <select
              value={channelSlug}
              onChange={(event) => setChannelSlug(event.target.value)}
              disabled={loadingChannels || channels.length === 0}
              className="h-10 min-w-48 border border-line bg-white px-3 text-sm text-ink outline-none focus:border-signal"
            >
              {channels.length === 0 && <option value="">No channels available</option>}
              {channels.map((channel) => (
                <option key={channel.slug} value={channel.slug}>{channel.name}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-muted">Publish time</span>
            <span className="flex h-10 items-center gap-2 border border-line bg-white px-3">
              <Clock3 size={14} className="text-ink-muted" />
              <input
                type="time"
                value={publishTime}
                onChange={(event) => setPublishTime(event.target.value)}
                className="w-24 bg-transparent text-sm outline-none"
                aria-label="Publish time"
              />
            </span>
          </label>
        </div>
      </section>

      {error && <div role="alert" className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {notice && <div role="status" className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
      {statusWarning && <div role="status" className="border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{statusWarning}</div>}

      {!loadingChannels && channels.length === 0 ? (
        <section className="border border-line bg-paper-card p-10 text-center">
          <CalendarDays size={28} className="mx-auto text-ink-muted" />
          <h2 className="mt-3 font-semibold text-ink">No channels to schedule</h2>
          <p className="mt-1 text-sm text-ink-muted">Create a channel before planning its video posts.</p>
          <Link href="/dashboard" className="mt-4 inline-flex text-sm font-semibold text-signal hover:underline">Go to channels</Link>
        </section>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0 border border-line bg-paper-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">{formatMonth(month)}</h2>
                <p className="text-xs text-ink-muted">
                  {selectedChannel?.name || "Selected channel"} · {scheduled.filter((topic) => topic.youtubeStatus === "scheduled").length} scheduled
                  {scheduled.some((topic) => topic.youtubeStatus === "processing") && ` · ${scheduled.filter((topic) => topic.youtubeStatus === "processing").length} processing`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                  className="border border-line p-2 text-ink-muted hover:bg-ink/5 hover:text-ink"
                  aria-label="Previous month"
                ><ChevronLeft size={16} /></button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDate(dateKey(now));
                  }}
                  className="border border-line px-3 py-2 text-xs font-semibold text-ink-muted hover:bg-ink/5 hover:text-ink"
                >Today</button>
                <button
                  type="button"
                  onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                  className="border border-line p-2 text-ink-muted hover:bg-ink/5 hover:text-ink"
                  aria-label="Next month"
                ><ChevronRight size={16} /></button>
              </div>
            </div>
            <div className="grid grid-cols-7 border-b border-line bg-paper-deep">
              {WEEKDAYS.map((day) => (
                <div key={day} className="px-1 py-2 text-center font-mono text-[10px] font-semibold uppercase text-ink-muted sm:px-2">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {calendarDays.map((day) => {
                const key = dateKey(day);
                const inCurrentMonth = day.getMonth() === month.getMonth();
                const isPast = key < todayKey;
                const isSelected = key === selectedDate;
                const dayEvents = scheduledByDay.get(key) || [];
                const postedEvents = postedByDay.get(key) || [];
                const failedEvents = failedByDay.get(key) || [];
                return (
                  <div
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    onDragOver={(event) => {
                      if (!isPast && videos.length > 0) event.preventDefault();
                    }}
                    onDrop={(event) => !isPast && handleDrop(event, key)}
                    className={`min-h-28 border-b border-r border-line p-1 transition-colors sm:min-h-36 sm:p-2 ${
                      !inCurrentMonth ? "bg-paper-deep/50" : "bg-white"
                    } ${isPast ? "text-ink-muted/60" : "hover:bg-signal/[0.03]"} ${
                      isSelected ? "ring-2 ring-inset ring-signal/60" : ""
                    } ${draggedTopicId && !isPast ? "bg-signal/[0.06]" : ""}`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                        key === todayKey ? "bg-signal font-semibold text-white" : inCurrentMonth ? "text-ink" : "text-ink-muted"
                      }`}>{day.getDate()}</span>
                      {dayEvents.length + postedEvents.length + failedEvents.length > 0 && (
                        <span className="font-mono text-[9px] text-ink-muted">
                          {dayEvents.length + postedEvents.length + failedEvents.length}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.map((topic) => (
                        <button
                          key={topic.topicId}
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setPayloadTopic(topic);
                          }}
                          className={`block truncate border-l-2 px-1.5 py-1 text-left text-[10px] leading-tight sm:text-xs ${
                            topic.youtubeStatus === "processing"
                              ? "border-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100"
                              : "border-red-500 bg-red-50 text-red-900 hover:bg-red-100"
                          }`}
                          title={`${getStatusLabel(topic.youtubeStatus)} · ${formatEventTime(topic.youtubeScheduledAt)} · ${topic.title}`}
                        >
                          <span className="mr-1 font-mono">{topic.youtubeStatus === "processing" ? "PROCESSING" : formatEventTime(topic.youtubeScheduledAt)}</span>
                          {topic.title}
                        </button>
                      ))}
                      {postedEvents.map((topic) => (
                        <button
                          key={`posted-${topic.topicId}`}
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setPayloadTopic(topic);
                          }}
                          className="block w-full truncate border-l-2 border-emerald-500 bg-emerald-50 px-1.5 py-1 text-left text-[10px] leading-tight text-emerald-900 hover:bg-emerald-100 sm:text-xs"
                          title={`Posted · ${topic.title}`}
                        >
                          <span className="mr-1 font-mono">POSTED</span>
                          {topic.title}
                        </button>
                      ))}
                      {failedEvents.map((topic) => (
                        <button
                          key={`failed-${topic.topicId}`}
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setPayloadTopic(topic);
                          }}
                          className="block w-full truncate border-l-2 border-rose-500 bg-rose-50 px-1.5 py-1 text-left text-[10px] leading-tight text-rose-900 hover:bg-rose-100 sm:text-xs"
                          title={`${getStatusLabel(topic.youtubeStatus)} · ${topic.title}`}
                        >
                          <span className="mr-1 font-mono">{topic.youtubeStatus.toUpperCase()}</span>
                          {topic.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 px-4 py-3 text-[11px] text-ink-muted">
              <span className="h-2.5 w-2.5 bg-red-500" />
              YouTube scheduled / processing
              <span className="ml-3 h-2.5 w-2.5 bg-emerald-500" />
              Posted
              <span className="ml-3 h-2.5 w-2.5 bg-rose-500" />
              Failed / partial / cancelled
              {loadingSchedule && <Loader2 size={13} className="ml-auto animate-spin text-signal" />}
            </div>
          </section>

          <aside className="border border-line bg-paper-card">
            <div className="border-b border-line px-4 py-3">
              <h2 className="font-semibold text-ink">Completed videos</h2>
              <p className="mt-0.5 text-xs text-ink-muted">Drag a video onto a date, or schedule it for the selected day.</p>
            </div>
            <div className="border-b border-line bg-paper-deep/60 px-4 py-3">
              <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-muted">Selected day</p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
                  weekday: "long", month: "long", day: "numeric", year: "numeric",
                })}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Posts are scheduled for {publishTime} local time.</p>
            </div>
            <div className="max-h-[65vh] space-y-3 overflow-y-auto p-3">
              {loadingSchedule ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <Loader2 size={18} className="mx-auto mb-2 animate-spin text-signal" />Loading videos...
                </div>
              ) : videos.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <Film size={20} className="mx-auto mb-2 opacity-50" />
                  No completed videos available to schedule.
                </div>
              ) : videos.map((topic) => (
                <article
                  key={topic.topicId}
                  draggable={schedulingTopicId !== topic.topicId}
                  onDragStart={(event) => {
                    setDraggedTopicId(topic.topicId);
                    event.dataTransfer.setData("text/plain", String(topic.topicId));
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => setDraggedTopicId(null)}
                  className={`border border-line bg-white p-3 transition-shadow ${
                    draggedTopicId === topic.topicId ? "opacity-50" : "hover:border-signal/50 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <GripVertical size={16} className="mt-0.5 shrink-0 cursor-grab text-ink-muted/60" />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setPayloadTopic(topic)}
                        className="line-clamp-2 text-sm font-semibold text-ink hover:text-signal"
                      >{topic.title}</button>
                      <p className="mt-1 flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink-muted">
                        <Film size={11} /> {topic.videoType === "short" ? "Short" : "Longform"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(schedulingTopicId)}
                    onClick={() => scheduleVideo(topic, selectedDate)}
                    className="mt-3 flex w-full items-center justify-center gap-2 border border-signal/30 bg-signal/5 px-3 py-2 text-xs font-semibold text-signal transition-colors hover:bg-signal hover:text-white disabled:cursor-wait disabled:opacity-60"
                  >
                    {schedulingTopicId === topic.topicId
                      ? <Loader2 size={13} className="animate-spin" />
                      : <Youtube size={13} />}
                    Schedule for this day
                  </button>
                </article>
              ))}
              {posted.length > 0 && (
                <div className="border-t border-line pt-3">
                  <p className="mb-2 px-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-700">Posted videos</p>
                  {posted.map((topic) => (
                    <article
                      key={`posted-list-${topic.topicId}`}
                      className="mb-3 border border-emerald-200 bg-emerald-50/40 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => setPayloadTopic(topic)}
                        className="w-full text-left"
                      >
                        <span className="mb-1 inline-flex border border-emerald-300 bg-emerald-100 px-1.5 py-0.5 text-[9px] font-mono font-semibold uppercase text-emerald-800">Posted</span>
                        <span className="line-clamp-2 block text-sm font-semibold text-ink hover:text-signal">{topic.title}</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(schedulingTopicId)}
                        onClick={() => scheduleVideo(topic, selectedDate)}
                        className="mt-3 flex w-full items-center justify-center gap-2 border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white disabled:cursor-wait disabled:opacity-60"
                      >
                        <RefreshCw size={13} />
                        Reschedule from selected day
                      </button>
                    </article>
                  ))}
                </div>
              )}
              {failed.length > 0 && (
                <div className="border-t border-line pt-3">
                  <p className="mb-2 px-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-rose-700">Failed / partial / cancelled posts</p>
                  {failed.map((topic) => (
                    <article
                      key={`failed-list-${topic.topicId}`}
                      className="mb-3 border border-rose-200 bg-rose-50/40 p-3"
                    >
                      <button
                        type="button"
                        onClick={() => setPayloadTopic(topic)}
                        className="w-full text-left"
                      >
                        <span className="mb-1 inline-flex border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[9px] font-mono font-semibold uppercase text-rose-800">
                          {getStatusLabel(topic.youtubeStatus)}
                        </span>
                        <span className="line-clamp-2 block text-sm font-semibold text-ink hover:text-signal">{topic.title}</span>
                      </button>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={Boolean(schedulingTopicId)}
                          onClick={() => repostVideo(topic)}
                          className="flex items-center justify-center gap-1 border border-emerald-300 bg-white px-2 py-2 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white disabled:cursor-wait disabled:opacity-60"
                        >
                          <RefreshCw size={12} />
                          Repost now
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(schedulingTopicId)}
                          onClick={() => scheduleVideo(topic, selectedDate)}
                          className="flex items-center justify-center gap-1 border border-red-300 bg-white px-2 py-2 text-[10px] font-semibold text-red-700 hover:bg-red-600 hover:text-white disabled:cursor-wait disabled:opacity-60"
                        >
                          <CalendarDays size={12} />
                          Reschedule
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {mounted && payloadTopic && createPortal(
                <div
                  className="fixed inset-0 z-[99999] flex h-screen w-screen items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
                  style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh" }}
                  onClick={(event) => {
                    if (event.target === event.currentTarget) setPayloadTopic(null);
                  }}
                >
                  <section
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Post payload for ${payloadTopic.title}`}
                    className="flex max-h-[85vh] w-full max-w-3xl flex-col border border-line bg-paper-card shadow-2xl"
                  >
                    <header className="flex items-start justify-between border-b border-line px-5 py-4">
                      <div className="min-w-0 pr-4">
                        <div className="mb-1 flex items-center gap-2">
                          <span className={`border px-1.5 py-0.5 text-[9px] font-mono font-semibold uppercase ${getStatusClasses(payloadTopic.youtubeStatus)}`}>
                            {payloadTopicStatusLabel}
                          </span>
                        </div>
                        <h2 className="truncate text-lg font-semibold text-ink">{payloadTopic.title}</h2>
                        <p className="mt-1 text-xs text-ink-muted">PostersHive payload</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPayloadTopic(null)}
                        className="p-1.5 text-ink-muted hover:bg-ink/5 hover:text-ink"
                        aria-label="Close payload modal"
                      >
                        <X size={18} />
                      </button>
                    </header>

                    <div className="min-h-0 flex-1 overflow-auto p-5">
                      {payloadTopicPayloads ? (
                        <pre className="overflow-auto border border-line bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
                          {JSON.stringify(payloadTopicPayloads, null, 2)}
                        </pre>
                      ) : (
                        <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                          No saved PostersHive payload is available for this older post.
                        </div>
                      )}
                    </div>

                    <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-4">
                      <button
                        type="button"
                        disabled={Boolean(schedulingTopicId)}
                        onClick={() => repostVideo(payloadTopic)}
                        className="inline-flex items-center gap-2 border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white disabled:cursor-wait disabled:opacity-60"
                      >
                        {schedulingTopicId === payloadTopic.topicId
                          ? <Loader2 size={14} className="animate-spin" />
                          : <RefreshCw size={14} />}
                        Repost now
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(schedulingTopicId)}
                        onClick={() => {
                          scheduleVideo(payloadTopic, selectedDate);
                          setPayloadTopic(null);
                        }}
                        className="inline-flex items-center gap-2 border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white disabled:cursor-wait disabled:opacity-60"
                      >
                        <CalendarDays size={14} />
                        Reschedule
                      </button>
                      <Link
                        href={`/dashboard/channels/${channelSlug}/topic/${payloadTopic.slug}`}
                        onClick={() => setPayloadTopic(null)}
                        className="inline-flex items-center gap-2 bg-signal px-4 py-2 text-xs font-semibold text-white hover:bg-signal-hover"
                      >
                        <ExternalLink size={14} />
                        Open Studio
                      </Link>
                    </footer>
                  </section>
                </div>,
                document.body
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
