import { NextResponse } from "next/server";
import { getDbSql, initDbSchema } from "@/lib/db";
import { scriptStructureToText } from "@/lib/defaultScriptStructure";

// GET /api/channels/[channel-name] - Fetch single channel by slug
export async function GET(request, { params }) {
  try {
    const rawSlug = (await params)?.["channel-name"] || "";
    const channelSlug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

    const sql = getDbSql();
    if (!sql) {
      return NextResponse.json({ channel: null }, { status: 404 });
    }

    await initDbSchema();

    const channels = await sql`
      SELECT 
        id,
        name,
        slug,
        handle,
        channel_url AS "channelUrl",
        description,
        tagline,
        niche,
        sub_niche AS "subNiche",
        content_category AS "contentCategory",
        target_audience AS "targetAudience",
        mission,
        value_proposition AS "valueProposition",
        personality,
        brand_positioning AS "brandPositioning",
        brand_promise AS "brandPromise",
        image_theme AS "imageTheme",
        thumbnail_theme AS "thumbnailTheme",
        thumbnail_archetype AS "thumbnailArchetype",
        thumbnail_accent_color AS "thumbnailAccentColor",
        thumbnail_use_main_character AS "thumbnailUseMainCharacter",
        thumbnail_include_text_hook AS "thumbnailIncludeTextHook",
        thumbnail_custom_rules AS "thumbnailCustomRules",
        audio_theme AS "audioTheme",
        upload_defaults AS "uploadDefaults",
        banner_url AS "bannerUrl",
        avatar_url AS "avatarUrl",
        default_voice AS "defaultVoice",
        tts_model AS "ttsModel",
        postershive_api AS "postershiveApi",
        script_structure AS "scriptStructure",
        channel_tags AS "channelTags",
        subtitles_enabled AS "subtitlesEnabled",
        subtitles_shorts AS "subtitlesShorts",
        subtitles_longform AS "subtitlesLongform",
        subtitle_style AS "subtitleStyle",
        use_image_pool AS "useImagePool",
        audio_effects AS "audioEffects",
        background_music AS "backgroundMusic",
        video_settings AS "videoSettings",
        prompt_settings AS "promptSettings",
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM channels
      WHERE slug = ${channelSlug}
      LIMIT 1;
    `;

    if (!channels || channels.length === 0) {
      return NextResponse.json({ error: "Channel not found", channel: null }, { status: 404 });
    }

    const ch = channels[0];
    const channelData = {
      ...ch,
      scriptStructure: scriptStructureToText(ch.scriptStructure),
    };

    return NextResponse.json({ channel: channelData });
  } catch (error) {
    console.error("Error fetching channel:", error);
    return NextResponse.json(
      { error: "Failed to fetch channel", channel: null },
      { status: 500 }
    );
  }
}

// PUT /api/channels/[channel-name] - Update channel fields
export async function PUT(request, { params }) {
  try {
    const rawSlug = (await params)?.["channel-name"] || "";
    const channelSlug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

    const sql = getDbSql();
    if (!sql) {
      return NextResponse.json(
        { error: "DATABASE_URL is not configured in .env" },
        { status: 503 }
      );
    }

    await initDbSchema();
    const body = await request.json();

    const name = body.name?.trim();
    if (!name) {
      return NextResponse.json(
        { error: "Channel name is required" },
        { status: 400 }
      );
    }

    let scriptStructure = null;
    const rawStructure = body.scriptStructure !== undefined ? body.scriptStructure : body.script_structure;
    if (rawStructure !== undefined && rawStructure !== null) {
      if (typeof rawStructure === "string") {
        scriptStructure = JSON.stringify({ text: rawStructure.trim() });
      } else if (typeof rawStructure === "object") {
        scriptStructure = JSON.stringify(rawStructure);
      }
    }

    let imageThemeValue = null;
    if (body.imageTheme !== undefined) {
      if (typeof body.imageTheme === "object" && body.imageTheme !== null) {
        imageThemeValue = JSON.stringify(body.imageTheme);
      } else if (typeof body.imageTheme === "string") {
        imageThemeValue = body.imageTheme.trim() || null;
      }
    }

    let uploadDefaultsValue;
    if (body.uploadDefaults !== undefined) {
      if (!body.uploadDefaults || typeof body.uploadDefaults !== "object" || Array.isArray(body.uploadDefaults)) {
        return NextResponse.json({ error: "uploadDefaults must be an object." }, { status: 400 });
      }
      uploadDefaultsValue = JSON.stringify(body.uploadDefaults);
    }

    const updated = await sql`
      UPDATE channels
      SET
        name = ${name},
        handle = ${body.handle || null},
        channel_url = ${body.channelUrl || null},
        description = ${body.description || null},
        tagline = ${body.tagline || null},
        niche = ${body.niche || null},
        sub_niche = ${body.subNiche || null},
        content_category = ${body.contentCategory || null},
        target_audience = ${body.targetAudience || null},
        mission = ${body.mission || null},
        value_proposition = ${body.valueProposition || null},
        personality = ${body.personality || null},
        brand_positioning = ${body.brandPositioning || null},
        brand_promise = ${body.brandPromise || null},
        image_theme = ${body.imageTheme !== undefined ? imageThemeValue : sql`image_theme`},
        thumbnail_theme = ${body.thumbnailTheme || null},
        thumbnail_archetype = ${body.thumbnailArchetype || body.thumbnail_archetype || 'documentary_noir'},
        thumbnail_accent_color = ${body.thumbnailAccentColor || body.thumbnail_accent_color || 'golden_amber'},
        thumbnail_use_main_character = ${body.thumbnailUseMainCharacter !== undefined ? Boolean(body.thumbnailUseMainCharacter) : (body.thumbnail_use_main_character !== undefined ? Boolean(body.thumbnail_use_main_character) : true)},
        thumbnail_include_text_hook = ${body.thumbnailIncludeTextHook !== undefined ? Boolean(body.thumbnailIncludeTextHook) : (body.thumbnail_include_text_hook !== undefined ? Boolean(body.thumbnail_include_text_hook) : false)},
        thumbnail_custom_rules = ${body.thumbnailCustomRules !== undefined ? body.thumbnailCustomRules : (body.thumbnail_custom_rules !== undefined ? body.thumbnail_custom_rules : null)},
        audio_theme = ${body.audioTheme || null},
        banner_url = ${body.bannerUrl !== undefined ? body.bannerUrl : null},
        avatar_url = ${body.avatarUrl !== undefined ? body.avatarUrl : null},
        default_voice = ${body.defaultVoice || 'af_heart'},
        tts_model = ${body.ttsModel || body.tts_model || 'kokoro'},
        postershive_api = ${body.postershiveApi !== undefined ? body.postershiveApi : (body.postershive_api !== undefined ? body.postershive_api : null)},
        script_structure = ${rawStructure !== undefined ? scriptStructure : sql`script_structure`},
        channel_tags = ${body.channelTags !== undefined ? body.channelTags : (body.channel_tags !== undefined ? body.channel_tags : null)},
        subtitles_enabled = ${body.subtitlesEnabled !== undefined ? Boolean(body.subtitlesEnabled) : true},
        subtitles_shorts = ${body.subtitlesShorts !== undefined ? Boolean(body.subtitlesShorts) : (body.subtitles_shorts !== undefined ? Boolean(body.subtitles_shorts) : true)},
        subtitles_longform = ${body.subtitlesLongform !== undefined ? Boolean(body.subtitlesLongform) : (body.subtitles_longform !== undefined ? Boolean(body.subtitles_longform) : false)},
        subtitle_style = ${body.subtitleStyle || body.subtitle_style || 'yellow_highlight'},
        use_image_pool = ${body.useImagePool !== undefined ? Boolean(body.useImagePool) : (body.use_image_pool !== undefined ? Boolean(body.use_image_pool) : false)},
        background_music = ${body.backgroundMusic !== undefined ? (typeof body.backgroundMusic === "string" ? body.backgroundMusic : JSON.stringify(body.backgroundMusic)) : sql`background_music`}::jsonb,
        video_settings = ${body.videoSettings !== undefined ? (typeof body.videoSettings === "string" ? body.videoSettings : JSON.stringify(body.videoSettings)) : (body.video_settings !== undefined ? (typeof body.video_settings === "string" ? body.video_settings : JSON.stringify(body.video_settings)) : sql`video_settings`)}::jsonb,
        prompt_settings = ${body.promptSettings !== undefined ? (typeof body.promptSettings === "string" ? body.promptSettings : JSON.stringify(body.promptSettings)) : (body.prompt_settings !== undefined ? (typeof body.prompt_settings === "string" ? body.prompt_settings : JSON.stringify(body.prompt_settings)) : sql`prompt_settings`)}::jsonb,
        upload_defaults = ${uploadDefaultsValue !== undefined ? uploadDefaultsValue : sql`upload_defaults`}::jsonb,
        status = ${body.status || 'Active'},
        updated_at = NOW()
      WHERE slug = ${channelSlug}
      RETURNING *;
    `;

    if (!updated || updated.length === 0) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }

    return NextResponse.json({ channel: updated[0] });
  } catch (error) {
    console.error("Error updating channel:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update channel" },
      { status: 500 }
    );
  }
}

// DELETE /api/channels/[channel-name] - Delete a channel and all its Cloudflare R2 media assets
export async function DELETE(request, { params }) {
  try {
    const rawSlug = (await params)?.["channel-name"] || "";
    const channelSlug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

    const sql = getDbSql();
    if (!sql) {
      return NextResponse.json(
        { error: "DATABASE_URL is not configured in .env" },
        { status: 503 }
      );
    }

    // 1. Fetch all asset keys for this channel from topic_assets and channel_image_pool before deleting
    const assetRows = await sql`
      SELECT ta.file_key 
      FROM topic_assets ta
      JOIN channels c ON c.id = ta.channel_id
      WHERE c.slug = ${channelSlug};
    `;

    const poolRows = await sql`
      SELECT cip.file_key
      FROM channel_image_pool cip
      JOIN channels c ON c.id = cip.channel_id
      WHERE c.slug = ${channelSlug};
    `;

    const keysToDelete = [
      ...(assetRows || []).map((r) => r.file_key),
      ...(poolRows || []).map((r) => r.file_key),
    ].filter(Boolean);

    // 2. Delete all physical files from Cloudflare R2 bucket
    if (keysToDelete.length > 0) {
      try {
        const { deleteMultipleFromR2 } = await import("@/lib/storage");
        await deleteMultipleFromR2(keysToDelete);
      } catch (r2Err) {
        console.warn("Could not delete some files from R2:", r2Err);
      }
    }

    // 3. Delete channel from database (cascades to pillars, topics, and topic_assets)
    await sql`
      DELETE FROM channels
      WHERE slug = ${channelSlug};
    `;

    return NextResponse.json({
      success: true,
      deletedSlug: channelSlug,
      deletedFilesCount: keysToDelete.length,
    });
  } catch (error) {
    console.error("Error deleting channel:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete channel" },
      { status: 500 }
    );
  }
}
