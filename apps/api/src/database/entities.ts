import { EntitySchema } from "typeorm";
const timestamps = {
  createdAt: {
    type: "timestamptz" as const,
    createDate: true,
    name: "created_at",
  },
  updatedAt: {
    type: "timestamptz" as const,
    updateDate: true,
    name: "updated_at",
  },
};
export const AdminUser = new EntitySchema({
  name: "AdminUser",
  tableName: "admin_users",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    email: { type: String, unique: true },
    passwordHash: { type: String, name: "password_hash" },
    isActive: { type: Boolean, default: true, name: "is_active" },
    lastLoginAt: { type: "timestamptz", nullable: true, name: "last_login_at" },
    ...timestamps,
  },
});
export const AdminSession = new EntitySchema({
  name: "AdminSession",
  tableName: "admin_sessions",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    adminUserId: { type: "uuid", name: "admin_user_id" },
    tokenHash: { type: String, unique: true, name: "token_hash" },
    expiresAt: { type: "timestamptz", name: "expires_at" },
    revokedAt: { type: "timestamptz", nullable: true, name: "revoked_at" },
    createdAt: { type: "timestamptz", createDate: true, name: "created_at" },
  },
  indices: [
    {
      name: "idx_admin_sessions_user_expires",
      columns: ["adminUserId", "expiresAt"],
    },
  ],
});
export const SeoSetting = new EntitySchema({
  name: "SeoSetting",
  tableName: "seo_settings",
  columns: {
    id: { type: Number, primary: true, default: 1 },
    siteTitle: { type: String, name: "site_title" },
    description: { type: "text" },
    keywords: { type: "text", default: "" },
    canonicalUrl: { type: String, name: "canonical_url" },
    ogTitle: { type: String, name: "og_title" },
    ogDescription: { type: "text", name: "og_description" },
    ...timestamps,
  },
});
export const BlogPost = new EntitySchema({
  name: "BlogPost",
  tableName: "blog_posts",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    slug: { type: String, unique: true },
    title: { type: String },
    excerpt: { type: "text", default: "" },
    content: { type: "text", default: "" },
    status: { type: String, default: "draft" },
    coverAssetId: { type: "uuid", nullable: true, name: "cover_asset_id" },
    publishedAt: { type: "timestamptz", nullable: true, name: "published_at" },
    ...timestamps,
  },
  indices: [
    {
      name: "idx_blog_posts_status_published",
      columns: ["status", "publishedAt"],
    },
  ],
});
export const Tag = new EntitySchema({
  name: "Tag",
  tableName: "tags",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    slug: { type: String, unique: true },
    name: { type: String },
    createdAt: { type: "timestamptz", createDate: true, name: "created_at" },
  },
});
export const PostTag = new EntitySchema({
  name: "PostTag",
  tableName: "post_tags",
  columns: {
    postId: { type: "uuid", primary: true, name: "post_id" },
    tagId: { type: "uuid", primary: true, name: "tag_id" },
  },
});
export const MediaAsset = new EntitySchema({
  name: "MediaAsset",
  tableName: "media_assets",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    objectKey: { type: String, unique: true, name: "object_key" },
    bucket: { type: String },
    filename: { type: String },
    contentType: { type: String, name: "content_type" },
    sizeBytes: { type: "bigint", name: "size_bytes" },
    altText: { type: "text", default: "", name: "alt_text" },
    width: { type: Number, nullable: true },
    height: { type: Number, nullable: true },
    createdAt: { type: "timestamptz", createDate: true, name: "created_at" },
  },
});
export const TrafficSource = new EntitySchema({
  name: "TrafficSource",
  tableName: "traffic_sources",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    name: { type: String },
    baseUrl: { type: String, name: "base_url" },
    encryptedApiKey: { type: "text", name: "encrypted_api_key" },
    keyIv: { type: String, name: "key_iv" },
    isActive: { type: Boolean, default: true, name: "is_active" },
    lastSyncedAt: {
      type: "timestamptz",
      nullable: true,
      name: "last_synced_at",
    },
    lastError: { type: "text", nullable: true, name: "last_error" },
    ...timestamps,
  },
});
export const TrafficDailyMetric = new EntitySchema({
  name: "TrafficDailyMetric",
  tableName: "traffic_daily_metrics",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    sourceId: { type: "uuid", name: "source_id" },
    metricDate: { type: "date", name: "metric_date" },
    pageViews: { type: Number, default: 0, name: "page_views" },
    uniqueVisitors: { type: Number, default: 0, name: "unique_visitors" },
    rawPayload: { type: "jsonb", nullable: true, name: "raw_payload" },
    createdAt: { type: "timestamptz", createDate: true, name: "created_at" },
  },
  uniques: [
    { name: "uq_traffic_source_date", columns: ["sourceId", "metricDate"] },
  ],
  indices: [{ name: "idx_traffic_metrics_date", columns: ["metricDate"] }],
});
export const AuditLog = new EntitySchema({
  name: "AuditLog",
  tableName: "audit_logs",
  columns: {
    id: { type: "bigint", primary: true, generated: "increment" },
    adminUserId: { type: "uuid", nullable: true, name: "admin_user_id" },
    action: { type: String },
    entityType: { type: String, name: "entity_type" },
    entityId: { type: String, nullable: true, name: "entity_id" },
    metadata: { type: "jsonb", nullable: true },
    ipAddress: { type: String, nullable: true, name: "ip_address" },
    createdAt: { type: "timestamptz", createDate: true, name: "created_at" },
  },
  indices: [{ name: "idx_audit_logs_created_at", columns: ["createdAt"] }],
});
export const MonitoringAppKey = new EntitySchema({
  name: "MonitoringAppKey",
  tableName: "monitoring_app_keys",
  columns: {
    app: { type: String, primary: true },
    ciphertext: { type: "text" },
  },
});

export const entities = [
  new EntitySchema({
    name: "PresenceAuthorization",
    tableName: "presence_authorizations",
    columns: {
      sessionId: { name: "session_id", type: String, primary: true },
      state: { type: String },
      verifier: { type: String },
      redirectUri: { name: "redirect_uri", type: String },
      owner: { type: String, nullable: true },
      expiresAt: { name: "expires_at", type: "timestamptz" },
    },
  }),
  new EntitySchema({
    name: "PresenceConnection",
    tableName: "presence_connections",
    columns: {
      sessionId: { name: "session_id", type: String, primary: true },
      state: { type: String, nullable: true },
      verifier: { type: String, nullable: true },
      tokens: { type: "text", nullable: true },
      expiresAt: { name: "expires_at", type: "timestamptz" },
    },
  }),
  MonitoringAppKey,
  AdminUser,
  AdminSession,
  SeoSetting,
  BlogPost,
  Tag,
  PostTag,
  MediaAsset,
  TrafficSource,
  TrafficDailyMetric,
  AuditLog,
];

