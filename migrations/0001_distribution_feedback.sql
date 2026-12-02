CREATE TABLE IF NOT EXISTS "distribution_channels" (
  "id" serial PRIMARY KEY NOT NULL,
  "key" text NOT NULL,
  "platform" text NOT NULL,
  "name" text NOT NULL,
  "language" text DEFAULT 'en' NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "auto_publish" boolean DEFAULT false NOT NULL,
  "require_approval" boolean DEFAULT true NOT NULL,
  "config" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "distribution_channels_key_uq" ON "distribution_channels" ("key");
CREATE INDEX IF NOT EXISTS "distribution_channels_enabled_idx" ON "distribution_channels" ("enabled", "platform", "language");

CREATE TABLE IF NOT EXISTS "distribution_posts" (
  "id" serial PRIMARY KEY NOT NULL,
  "article_id" integer NOT NULL REFERENCES "articles"("id") ON DELETE cascade,
  "channel_id" integer NOT NULL REFERENCES "distribution_channels"("id") ON DELETE cascade,
  "language" text NOT NULL,
  "platform" text NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "article_url" text NOT NULL,
  "original_url" text NOT NULL,
  "external_id" text,
  "attempts" integer DEFAULT 0 NOT NULL,
  "last_error" text,
  "scheduled_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "distribution_posts_uq" ON "distribution_posts" ("article_id", "channel_id", "language");
CREATE INDEX IF NOT EXISTS "distribution_posts_status_idx" ON "distribution_posts" ("status", "scheduled_at");
CREATE INDEX IF NOT EXISTS "distribution_posts_article_idx" ON "distribution_posts" ("article_id");

CREATE TABLE IF NOT EXISTS "feedback_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "article_id" integer REFERENCES "articles"("id") ON DELETE cascade,
  "distribution_post_id" integer REFERENCES "distribution_posts"("id") ON DELETE set null,
  "source_id" integer REFERENCES "sources"("id") ON DELETE set null,
  "platform" text,
  "language" text,
  "event_type" text NOT NULL,
  "value" real DEFAULT 1 NOT NULL,
  "sentiment" real,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "feedback_events_article_idx" ON "feedback_events" ("article_id", "created_at");
CREATE INDEX IF NOT EXISTS "feedback_events_source_idx" ON "feedback_events" ("source_id", "created_at");
CREATE INDEX IF NOT EXISTS "feedback_events_platform_idx" ON "feedback_events" ("platform", "created_at");

CREATE TABLE IF NOT EXISTS "learning_signals" (
  "id" serial PRIMARY KEY NOT NULL,
  "scope" text NOT NULL,
  "scope_key" text NOT NULL,
  "score" real DEFAULT 0 NOT NULL,
  "confidence" real DEFAULT 0 NOT NULL,
  "sample_size" integer DEFAULT 0 NOT NULL,
  "positive" real DEFAULT 0 NOT NULL,
  "negative" real DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "learning_signals_uq" ON "learning_signals" ("scope", "scope_key");
CREATE INDEX IF NOT EXISTS "learning_signals_scope_idx" ON "learning_signals" ("scope", "score");
