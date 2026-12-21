import { NextResponse } from "next/server";
import { getDbSql, initDbSchema } from "@/lib/db";
import { getPosthiveScheduledPostId, normalizePosthiveYoutubeResult } from "@/lib/posthive-youtube";
import { resolvePosthiveConfig } from "@/lib/posthive-config";

function getPosthiveYoutubeResult(post) {
  return post?.results?.youtube || {};
}

async function refreshScheduledPostStatuses(sql, topics, rawApiKey) {
  const scheduledTopics = topics.filter(
    (topic) => ["scheduled", "processing"].includes(topic.youtubeStatus) && topic.youtubeScheduledAt
  );
  if (scheduledTopics.length === 0) return null;

  const topicsByPostId = new Map();
  let missingPostIdCount = 0;
  for (const topic of scheduledTopics) {
    const postId = getPosthiveScheduledPostId(topic.publishedPlatforms);
    if (postId) {
      topicsByPostId.set(String(postId), topic);
    } else {
      missingPostIdCount += 1;
    }
  }

  const warnings = [];
  if (missingPostIdCount > 0) {
    warnings.push(`${missingPostIdCount} scheduled video(s) have no saved PostHive post ID.`);
  }
  if (topicsByPostId.size === 0) return warnings.join(" ");

  const { scheduleUrl, apiKey } = resolvePosthiveConfig(rawApiKey);
  if (!scheduleUrl || !apiKey) {
    warnings.push("Configure the PostHive API URL and API key to refresh scheduled statuses.");
    return warnings.join(" ");
  }

  try {
    const response = await fetch(scheduleUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "x-api-key": apiKey,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error(`[Schedule API] PostHive status request failed with HTTP ${response.status}.`);
      warnings.push(`PostHive status refresh failed (HTTP ${response.status}).`);
      return warnings.join(" ");
    }

    const data = await response.json();
    if (!Array.isArray(data.posts)) {
      console.error("[Schedule API] PostHive status response did not contain a posts array.");
      warnings.push("PostHive returned an invalid status response.");
      return warnings.join(" ");
    }

    const postsById = new Map(data.posts.map((post) => [String(post.id), post]));
    let unmatchedPostCount = 0;
    for (const [postId, topic] of topicsByPostId) {
      const post = postsById.get(postId);
      if (!post) {
        unmatchedPostCount += 1;
        continue;
      }

      const postStatus = String(post.status || "").toLowerCase();
      if (!["scheduled", "processing", "posted", "partial", "failed", "cancelled"].includes(postStatus)) {
        unmatchedPostCount += 1;
        continue;
      }

      const youtubeResult = getPosthiveYoutubeResult(post);
      const normalizedResult = normalizePosthiveYoutubeResult({ results: { youtube: youtubeResult } });
      const localStatus = postStatus === "posted" ? "published" : postStatus;
      const publishedAt = postStatus === "posted"
        ? youtubeResult.publishedAt ||
          youtubeResult.uploadedAt ||
          post.published_at ||
          post.scheduled_at ||
          topic.youtubeScheduledAt
        : null;

      await sql`
        UPDATE topics
        SET
          youtube_status = ${localStatus},
          youtube_video_id = COALESCE(${normalizedResult.videoId}, youtube_video_id),
          youtube_url = COALESCE(${normalizedResult.url}, youtube_url),
          youtube_published_at = CASE
            WHEN ${postStatus === "posted"} THEN COALESCE(${publishedAt}, youtube_published_at)
            ELSE youtube_published_at
          END,
          youtube_scheduled_at = CASE
            WHEN ${postStatus === "posted"} THEN NULL
            ELSE youtube_scheduled_at
          END,
          updated_at = NOW()
        WHERE id = ${topic.topicId};
      `;

      topic.youtubeStatus = localStatus;
      topic.youtubeVideoId = normalizedResult.videoId || topic.youtubeVideoId;
      topic.youtubeUrl = normalizedResult.url || topic.youtubeUrl;
      if (postStatus === "posted") {
        topic.youtubePublishedAt = publishedAt || topic.youtubePublishedAt;
        topic.youtubeScheduledAt = null;
      }
    }

    if (unmatchedPostCount > 0) {
      warnings.push(`${unmatchedPostCount} scheduled video status(es) were not found in PostHive.`);
    }
  } catch (error) {
    console.error("[Schedule API] Could not refresh PostHive statuses:", error);
    warnings.push("Could not reach PostHive to refresh scheduled statuses.");
  }

  return warnings.length > 0 ? warnings.join(" ") : null;
}

export async function GET(request, { params }) {
  try {
    const rawSlug = (await params)?.["channel-name"] || "";
    const channelSlug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
    const sql = getDbSql();
    if (!sql) {
      return NextResponse.json(
        { videos: [], scheduled: [], posted: [], failed: [], statusRefreshWarning: null },
        { status: 503 }
      );
    }

    await initDbSchema();
    const topics = await sql`
      SELECT
        t.id AS "topicId",
        t.title,
        t.slug,
        t.master_video_url AS "masterVideoUrl",
        t.thumbnail_url AS "thumbnailUrl",
        t.story_description AS "storyDescription",
        COALESCE(t.video_type, 'longform') AS "videoType",
        t.youtube_video_id AS "youtubeVideoId",
        t.youtube_url AS "youtubeUrl",
        t.youtube_status AS "youtubeStatus",
        t.youtube_scheduled_at AS "youtubeScheduledAt",
        t.youtube_published_at AS "youtubePublishedAt",
        t.published_platforms AS "publishedPlatforms",
        c.postershive_api AS "postershiveApi"
      FROM topics t
      JOIN channels c ON c.id = t.channel_id
      WHERE c.slug = ${channelSlug}
        AND t.master_video_url IS NOT NULL
        AND t.master_video_url <> ''
        AND t.master_video_url <> 'generated'
        AND t.thumbnail_url IS NOT NULL
        AND t.thumbnail_url <> ''
        AND t.thumbnail_url <> 'generated'
        AND t.story_description IS NOT NULL
        AND t.story_description <> ''
      ORDER BY t.title ASC;
    `;

    const rawApiKey = String(topics?.[0]?.postershiveApi || "").trim();
    const statusRefreshWarning = await refreshScheduledPostStatuses(sql, topics || [], rawApiKey);
    const scheduled = [];
    const posted = [];
    const failed = [];
    const videos = [];
    for (const topic of topics || []) {
      const publicTopic = { ...topic };
      delete publicTopic.postershiveApi;
      if (
        ["scheduled", "processing"].includes(publicTopic.youtubeStatus) &&
        publicTopic.youtubeScheduledAt
      ) {
        scheduled.push(publicTopic);
      } else if (
        ["failed", "partial", "cancelled"].includes(publicTopic.youtubeStatus) &&
        publicTopic.youtubeScheduledAt
      ) {
        failed.push(publicTopic);
      } else if (
        publicTopic.youtubeStatus === "published" ||
        publicTopic.youtubeStatus === "posted" ||
        publicTopic.youtubeStatus === "live" ||
        publicTopic.youtubeVideoId ||
        publicTopic.youtubeUrl ||
        publicTopic.youtubePublishedAt ||
        (!publicTopic.youtubeStatus && publicTopic.publishedPlatforms)
      ) {
        posted.push(publicTopic);
      } else if (
        !publicTopic.youtubeVideoId &&
        !publicTopic.youtubeUrl &&
        (!publicTopic.youtubeStatus || publicTopic.youtubeStatus === "failed")
      ) {
        videos.push(publicTopic);
      }
    }

    return NextResponse.json({ videos, scheduled, posted, failed, statusRefreshWarning });
  } catch (error) {
    console.error("Error fetching channel schedule:", error);
    return NextResponse.json(
      { error: "Failed to fetch channel schedule" },
      { status: 500 }
    );
  }
}
