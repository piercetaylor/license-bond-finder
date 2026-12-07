CREATE TYPE "public"."requirement_status" AS ENUM('extracted', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."review_action" AS ENUM('approve', 'reject', 'edit');--> statement-breakpoint
CREATE TABLE "bond_requirement" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bond_requirement_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"state" char(2) NOT NULL,
	"slug" text NOT NULL,
	"bond_name" text NOT NULL,
	"license_type" text NOT NULL,
	"activity_keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"amount_cents" bigint,
	"amount_text" text,
	"obligee" text,
	"agency" text,
	"citation" text,
	"source_id" integer NOT NULL,
	"evidence_quote" text NOT NULL,
	"status" "requirement_status" DEFAULT 'extracted' NOT NULL,
	"reject_reason" text,
	"model" text NOT NULL,
	"extracted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "amount_cents_positive" CHECK ("bond_requirement"."amount_cents" IS NULL OR "bond_requirement"."amount_cents" > 0),
	CONSTRAINT "amount_text_with_cents" CHECK ("bond_requirement"."amount_cents" IS NULL OR "bond_requirement"."amount_text" IS NOT NULL),
	CONSTRAINT "reviewed_when_approved" CHECK ("bond_requirement"."status" <> 'approved' OR ("bond_requirement"."reviewed_by" IS NOT NULL AND "bond_requirement"."reviewed_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "review_event" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "review_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"requirement_id" integer NOT NULL,
	"actor" text NOT NULL,
	"action" "review_action" NOT NULL,
	"field" text,
	"from_value" text,
	"to_value" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_document" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "source_document_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"key" text NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"retrieved_on" date NOT NULL,
	"body" text NOT NULL,
	"sha256" char(64) NOT NULL,
	CONSTRAINT "source_document_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "bond_requirement" ADD CONSTRAINT "bond_requirement_source_id_source_document_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source_document"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_event" ADD CONSTRAINT "review_event_requirement_id_bond_requirement_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "public"."bond_requirement"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bond_requirement_approved_slug" ON "bond_requirement" USING btree ("state","slug") WHERE "bond_requirement"."status" = 'approved';--> statement-breakpoint
CREATE INDEX "bond_requirement_state_status" ON "bond_requirement" USING btree ("state","status");--> statement-breakpoint
CREATE INDEX "review_event_requirement" ON "review_event" USING btree ("requirement_id");