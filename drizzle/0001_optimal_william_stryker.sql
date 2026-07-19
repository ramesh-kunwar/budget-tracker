CREATE TYPE "public"."google_sync_status" AS ENUM('active', 'error', 'revoked');--> statement-breakpoint
CREATE TABLE "google_sync_connections" (
	"user_id" text PRIMARY KEY NOT NULL,
	"google_account_email" text NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"access_token_expires_at" timestamp with time zone NOT NULL,
	"spreadsheet_id" text,
	"sheet_row_map" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "google_sync_status" DEFAULT 'active' NOT NULL,
	"last_synced_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "google_sync_connections" ADD CONSTRAINT "google_sync_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;