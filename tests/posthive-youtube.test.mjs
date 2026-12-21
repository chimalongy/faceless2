import test from "node:test";
import assert from "node:assert/strict";
import {
  getPosthiveScheduledPostId,
  normalizePosthiveYoutubeMetadata,
  normalizePosthiveYoutubeResult,
} from "../src/lib/posthive-youtube.js";

test("normalizes optional YouTube metadata into the PostersHive API field names", () => {
  assert.deepEqual(normalizePosthiveYoutubeMetadata({
    categoryId: "22",
    madeForKids: false,
    aiGenerated: true,
  }), {
    category_id: "22",
    made_for_kids: false,
    ai_generated: true,
  });
});

test("accepts snake-case YouTube metadata and omits unspecified values", () => {
  assert.deepEqual(normalizePosthiveYoutubeMetadata({
    category_id: 24,
    made_for_kids: true,
  }), {
    category_id: "24",
    made_for_kids: true,
  });
  assert.deepEqual(normalizePosthiveYoutubeMetadata({}), {});
});

test("applies channel YouTube defaults and lets per-video values override them", () => {
  const defaults = {
    categoryId: "22",
    madeForKids: false,
    aiGenerated: true,
    videoLanguage: "en",
    audioLanguage: "en-US",
    notifySubscribers: true,
    recordingLocation: "London, United Kingdom",
  };
  assert.deepEqual(normalizePosthiveYoutubeMetadata({
    categoryId: "27",
    madeForKids: true,
    youtubeRecordingDate: "2026-12-20",
  }, defaults), {
    category_id: "27",
    made_for_kids: true,
    ai_generated: true,
    youtube_video_language: "en",
    youtube_audio_language: "en-US",
    youtube_notify_subscribers: true,
    youtube_recording_date: "2026-12-20",
    youtube_recording_location: "London, United Kingdom",
  });
});

test("rejects malformed YouTube metadata instead of silently dropping it", () => {
  assert.throws(() => normalizePosthiveYoutubeMetadata({ categoryId: "music" }), /category ID/);
  assert.throws(() => normalizePosthiveYoutubeMetadata({ categoryId: 0 }), /category ID/);
  assert.throws(() => normalizePosthiveYoutubeMetadata({ madeForKids: "false" }), /must be a boolean/);
  assert.throws(() => normalizePosthiveYoutubeMetadata({ youtubeVideoLanguage: "not_a_language" }), /valid BCP-47/);
  assert.throws(() => normalizePosthiveYoutubeMetadata({ youtubeNotifySubscribers: "yes" }), /must be a boolean/);
  assert.throws(() => normalizePosthiveYoutubeMetadata({ youtubeRecordingDate: "not-a-date" }), /valid ISO-8601/);
});

test("normalizes immediate PostHive response without treating Anaella ID as YouTube ID", () => {
  const result = normalizePosthiveYoutubeResult({
    success: true,
    postId: "anaella-post-123",
    results: {
      youtube: {
        success: true,
        postId: "anaella-post-123",
        anaellaPostId: "anaella-post-123",
        status: "publishing",
        youtubeUrl: null,
      },
    },
  });

  assert.deepEqual(result, {
    anaellaPostId: "anaella-post-123",
    status: "publishing",
    videoId: null,
    url: null,
  });
});

test("normalizes native scheduled response and preserves Anaella scheduling ID", () => {
  const result = normalizePosthiveYoutubeResult({
    scheduled: true,
    results: {
      youtube: {
        anaellaPostId: "anaella-scheduled-123",
        status: "scheduled",
        scheduledOnYouTube: true,
      },
    },
  });

  assert.equal(result.anaellaPostId, "anaella-scheduled-123");
  assert.equal(result.status, "scheduled");
  assert.equal(result.videoId, null);
});

test("does not mistake PostHive QStash job ID for an Anaella or YouTube ID", () => {
  const result = normalizePosthiveYoutubeResult({
    scheduled: true,
    results: {
      youtube: {
        scheduled: true,
        postId: "posthive-database-job-123",
      },
    },
  });

  assert.equal(result.anaellaPostId, null);
  assert.equal(result.status, "scheduled");
  assert.equal(result.videoId, null);
});

test("extracts the PostHive scheduled post ID from the saved publish response", () => {
  assert.equal(getPosthiveScheduledPostId({
    youtube: {
      scheduled: true,
      results: {
        youtube: {
          postId: "8c2f9481-a111-4a2d-bb7a-74f7d8ba1b11",
        },
      },
    },
  }), "8c2f9481-a111-4a2d-bb7a-74f7d8ba1b11");

  assert.equal(getPosthiveScheduledPostId({
    youtube: {
      anaellaPostId: "not-a-posthive-schedule-id",
    },
  }), null);
});

test("extracts a real YouTube video ID from the returned watch URL", () => {
  const result = normalizePosthiveYoutubeResult({
    results: {
      youtube: {
        status: "published",
        youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk",
      },
    },
  });

  assert.equal(result.videoId, "abcdefghijk");
  assert.equal(result.url, "https://www.youtube.com/watch?v=abcdefghijk");
  assert.equal(result.status, "published");
});

test("does not accept an Anaella-style identifier as a YouTube video ID", () => {
  const result = normalizePosthiveYoutubeResult({
    results: {
      youtube: {
        status: "publishing",
        videoId: "anaella-post-123",
      },
    },
  });

  assert.equal(result.videoId, null);
  assert.equal(result.url, null);
  assert.equal(result.status, "publishing");
});
