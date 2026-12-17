-- ==============================================================================
-- FACELESS 2.0 - NEON POSTGRESQL DATABASE SCHEMA
-- ==============================================================================
-- Run this script in the Neon SQL Editor or via psql to create the full relational schema.

-- 1. CHANNELS TABLE
-- Stores channel identity, social handles, URLs, and all 17 canonical brand strategy & theme directives.
CREATE TABLE IF NOT EXISTS channels (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    handle TEXT,
    channel_url TEXT,
    description TEXT,
    tagline TEXT,
    niche TEXT,
    sub_niche TEXT,
    content_category TEXT,
    target_audience TEXT,
    mission TEXT,
    value_proposition TEXT,
    personality TEXT,
    brand_positioning TEXT,
    brand_promise TEXT,
    image_theme TEXT,
    thumbnail_theme TEXT,
    audio_theme TEXT,
    banner_url TEXT,
    avatar_url TEXT,
    default_voice TEXT DEFAULT 'af_heart',
    tts_model TEXT DEFAULT 'kokoro',
    audio_effects JSONB DEFAULT '{"enabled": false}'::jsonb,
    background_music JSONB DEFAULT '{"enabled": false, "volume": 0.15}'::jsonb,
    video_settings JSONB DEFAULT '{"use_overlay": false, "longs_overlay_id": null, "shorts_overlay_id": null}'::jsonb,
    prompt_settings JSONB DEFAULT '{}'::jsonb,
    postershive_api TEXT,
    script_structure JSONB,
    channel_tags TEXT,
    status TEXT DEFAULT 'Active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CONTENT PILLARS TABLE
-- Stores content pillars referencing channel_id foreign key.
CREATE TABLE IF NOT EXISTS content_pillars (
    id SERIAL PRIMARY KEY,
    channel_id INT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    tag TEXT,
    description TEXT,
    tone TEXT,
    content_length TEXT,
    content_words_count TEXT,
    use_main_character BOOLEAN DEFAULT FALSE,
    main_character_description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_channel_pillar UNIQUE (channel_id, slug)
);

-- 3. TOPICS TABLE
-- Stores story topics referencing channel_id and pillar_id foreign keys, with script, scenes, thumbnail, and master cut.
CREATE TABLE IF NOT EXISTS topics (
    id SERIAL PRIMARY KEY,
    channel_id INT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    pillar_id INT REFERENCES content_pillars(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    script_content TEXT,
    scenes_json JSONB,
    thumbnail_url TEXT,
    thumbnail_prompt TEXT,
    story_description TEXT,
    master_video_url TEXT,
    video_type TEXT DEFAULT 'longform',
    aspect_ratio TEXT DEFAULT '16:9',
    parent_topic_id INT REFERENCES topics(id) ON DELETE SET NULL,
    youtube_video_id TEXT,
    youtube_url TEXT,
    youtube_published_at TIMESTAMPTZ,
    youtube_anaella_post_id TEXT,
    youtube_status TEXT,
    youtube_scheduled_at TIMESTAMPTZ,
    tiktok_publish_id TEXT,
    tiktok_published_at TIMESTAMPTZ,
    published_platforms JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_channel_topic UNIQUE (channel_id, slug)
);

-- 4. TOPIC ASSETS TABLE
-- Records media files stored in Cloudflare R2 bucket (thumbnails, audio voiceovers, scene images, video clips, master cuts).
CREATE TABLE IF NOT EXISTS topic_assets (
    id SERIAL PRIMARY KEY,
    topic_id INT REFERENCES topics(id) ON DELETE CASCADE,
    channel_id INT REFERENCES channels(id) ON DELETE CASCADE,
    asset_type TEXT NOT NULL, -- 'thumbnail', 'audio', 'image', 'video', 'completedvideo'
    scene_index INT,
    file_url TEXT NOT NULL,
    file_key TEXT NOT NULL,
    file_name TEXT,
    mime_type TEXT,
    size_bytes BIGINT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4a. DETACHED MODAL BULK AUDIO JOBS
-- Modal writes scene assets and progress here so Trigger.dev does not poll Modal.
CREATE TABLE IF NOT EXISTS audio_generation_jobs (
    generation_id TEXT PRIMARY KEY,
    channel_id INT REFERENCES channels(id) ON DELETE CASCADE,
    topic_id INT REFERENCES topics(id) ON DELETE CASCADE,
    total_scenes INT NOT NULL DEFAULT 0,
    processed_scenes INT NOT NULL DEFAULT 0,
    succeeded_scenes INT NOT NULL DEFAULT 0,
    failed_scenes INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'queued',
    results JSONB NOT NULL DEFAULT '[]'::jsonb,
    error TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. IMAGE ENDPOINTS TABLE
-- Multiple image generation accounts with generation URLs and integer usage counters.
CREATE TABLE IF NOT EXISTS image_endpoints (
    id SERIAL PRIMARY KEY,
    account_email TEXT NOT NULL,
    gen_url TEXT NOT NULL,
    usage INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. AUDIO ENDPOINTS TABLE
-- Multiple audio/TTS accounts with generation URLs and integer usage counters.
CREATE TABLE IF NOT EXISTS audio_endpoints (
    id SERIAL PRIMARY KEY,
    account_email TEXT NOT NULL,
    gen_url TEXT NOT NULL,
    usage INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. LLM ACCOUNTS TABLE
-- Multiple LLM accounts with provider account ID, source ('gemini', 'openrouter', 'nvidia'), API token/key, and timestamps.
CREATE TABLE IF NOT EXISTS llm_accounts (
    id SERIAL PRIMARY KEY,
    account_email TEXT NOT NULL,
    source TEXT DEFAULT 'gemini', -- 'gemini', 'openrouter', or 'nvidia'
    account_id TEXT,
    api_token TEXT NOT NULL,
    created TIMESTAMPTZ DEFAULT NOW(),
    updated TIMESTAMPTZ DEFAULT NOW()
);

-- 8. GENERAL SETTINGS TABLE
-- Stores global system configuration such as default LLM model, script gen model, scene gen model, sources, and base URLs.
CREATE TABLE IF NOT EXISTS general_settings (
    id SERIAL PRIMARY KEY,
    default_llm_source TEXT DEFAULT 'gemini',
    default_llm_model TEXT DEFAULT 'gemini-2.5-flash',
    script_gen_source TEXT DEFAULT 'gemini',
    script_gen_strict_source BOOLEAN DEFAULT false,
    script_gen_model TEXT DEFAULT 'gemini-2.5-flash',
    script_gen_strict_model BOOLEAN DEFAULT false,
    scene_gen_source TEXT DEFAULT 'gemini',
    scene_gen_strict_source BOOLEAN DEFAULT false,
    scene_gen_model TEXT DEFAULT 'gemini-2.5-flash',
    scene_gen_strict_model BOOLEAN DEFAULT false,
    gemma_base_url TEXT DEFAULT 'https://generativelanguage.googleapis.com/v1beta/openai/',
    open_router_base_url TEXT DEFAULT 'https://openrouter.ai/api/v1',
    nvidia_base_url TEXT DEFAULT 'https://integrate.api.nvidia.com/v1',
    modal_video_render_url TEXT DEFAULT 'https://me-chimaobi--faceless-video-renderer-api.modal.run',
    modal_scene_merger_url TEXT DEFAULT 'https://chima-geniusdomains--faceless-scene-merger-api.modal.run',
    modal_audio_transcription_url TEXT DEFAULT 'https://me-chimaobi--whisper-api-optimized-whisperservice-transcribe.modal.run',
    modal_qwen_tts_url TEXT DEFAULT 'https://geniusdomainnames--qwen3-tts-custom-web.modal.run',
    modal_qwen_voice_clone_url TEXT DEFAULT 'https://geniusdomainnames--qwen3-tts-voice-cloner.modal.run',
    modal_fish_voice_clone_url TEXT DEFAULT 'https://geniusdomainnames--faceless-fish-s2-tts-serve.modal.run',
    show_shorts_title_overlay BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. CHANNEL IMAGE POOL TABLE
-- Dedicated pool of images for a channel, split into shorts (9:16) and longform (16:9) formats.
CREATE TABLE IF NOT EXISTS channel_image_pool (
    id SERIAL PRIMARY KEY,
    channel_id INT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    pool_type TEXT NOT NULL CHECK (pool_type IN ('shorts', 'longform')),
    file_url TEXT NOT NULL,
    file_key TEXT NOT NULL,
    file_name TEXT,
    mime_type TEXT DEFAULT 'image/png',
    size_bytes BIGINT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- INDEXES FOR HIGH-SPEED QUERIES
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_channels_slug ON channels(slug);
CREATE INDEX IF NOT EXISTS idx_pillars_channel_id ON content_pillars(channel_id);
CREATE INDEX IF NOT EXISTS idx_topics_channel_id ON topics(channel_id);
CREATE INDEX IF NOT EXISTS idx_topics_pillar_id ON topics(pillar_id);
CREATE INDEX IF NOT EXISTS idx_topic_assets_topic_id ON topic_assets(topic_id);
CREATE INDEX IF NOT EXISTS idx_topic_assets_channel_id ON topic_assets(channel_id);
CREATE INDEX IF NOT EXISTS idx_image_endpoints_email ON image_endpoints(account_email);
CREATE INDEX IF NOT EXISTS idx_audio_endpoints_email ON audio_endpoints(account_email);
CREATE INDEX IF NOT EXISTS idx_llm_accounts_email ON llm_accounts(account_email);
CREATE INDEX IF NOT EXISTS idx_channel_image_pool_lookup ON channel_image_pool(channel_id, pool_type);

-- 10. VIDEO OVERLAYS TABLE
-- Global library of video overlays (film grain, light leaks, glitch, dust) for scene composition.
CREATE TABLE IF NOT EXISTS video_overlays (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_key TEXT NOT NULL,
    file_name TEXT,
    mime_type TEXT DEFAULT 'video/mp4',
    aspect_ratio TEXT DEFAULT 'all', -- '16:9', '9:16', 'all'
    size_bytes BIGINT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_video_overlays_aspect ON video_overlays(aspect_ratio);

-- 11. VOICE CLONES TABLE
-- Records custom cloned voice profiles, their source engine model ('fish' or 'qwen'), transcripts, and metadata.
CREATE TABLE IF NOT EXISTS voice_clones (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    model TEXT NOT NULL DEFAULT 'fish', -- 'fish' or 'qwen'
    ref_text TEXT,
    reference_audio_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voice_clones_name ON voice_clones(name);
CREATE INDEX IF NOT EXISTS idx_voice_clones_model ON voice_clones(model);
