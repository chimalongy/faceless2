import { NextResponse } from "next/server";
import { getDbSql, initDbSchema } from "@/lib/db";

export async function GET(request, { params }) {
  try {
    const rawSlug = (await params)?.["channel-name"] || "";
    const channelSlug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
    const sql = getDbSql();
    if (!sql) {
      return NextResponse.json({ videos: [], scheduled: [] }, { status: 503 });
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
        t.published_platforms AS "publishedPlatforms"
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

    const scheduled = [];
    const posted = [];
    const videos = [];
    for (const topic of topics || []) {
      if (topic.youtubeStatus === "scheduled" && topic.youtubeScheduledAt) {
        scheduled.push(topic);
      } else if (
        topic.youtubeStatus === "published" ||
        topic.youtubeStatus === "posted" ||
        topic.youtubeStatus === "live" ||
        topic.youtubeVideoId ||
        topic.youtubeUrl ||
        topic.youtubePublishedAt ||
        topic.publishedPlatforms
      ) {
        posted.push(topic);
      } else if (
        !topic.youtubeVideoId &&
        !topic.youtubeUrl &&
        (!topic.youtubeStatus || topic.youtubeStatus === "failed")
      ) {
        videos.push(topic);
      }
    }

    return NextResponse.json({ videos, scheduled, posted });
  } catch (error) {
    console.error("Error fetching channel schedule:", error);
    return NextResponse.json(
      { error: "Failed to fetch channel schedule" },
      { status: 500 }
    );
  }
}
