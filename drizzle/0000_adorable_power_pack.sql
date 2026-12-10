CREATE TABLE "alerts" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"score" integer NOT NULL,
	"band" text NOT NULL,
	"reasons" jsonb NOT NULL,
	"inputs" jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"random" boolean DEFAULT false,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "amenities" (
	"outlet_id" text NOT NULL,
	"key" text NOT NULL,
	"declared" text NOT NULL,
	"status" text NOT NULL,
	"source" text NOT NULL,
	"confirmed_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"disputed" boolean DEFAULT false,
	CONSTRAINT "amenities_outlet_id_key_pk" PRIMARY KEY("outlet_id","key")
);
--> statement-breakpoint
CREATE TABLE "amenity_votes" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"key" text NOT NULL,
	"user_id" text NOT NULL,
	"yes" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit" (
	"id" text PRIMARY KEY NOT NULL,
	"actor" text,
	"action" text NOT NULL,
	"entity" text,
	"entity_id" text,
	"data" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"outlet_id" text,
	"status" text NOT NULL,
	"reason" text,
	"image_hash" text NOT NULL,
	"file_id" text,
	"fields" jsonb NOT NULL,
	"confidence" jsonb NOT NULL,
	"checks" jsonb NOT NULL,
	"bill_no" text,
	"date_time" text,
	"amount" double precision,
	"reader" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"flagged" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "certificates" (
	"id" text PRIMARY KEY NOT NULL,
	"nozzle_id" text NOT NULL,
	"outlet_id" text NOT NULL,
	"uploaded_by" text NOT NULL,
	"file_id" text,
	"ref_no" text NOT NULL,
	"issued_on" text NOT NULL,
	"expires_on" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chargers" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"label" text NOT NULL,
	"kw" integer NOT NULL,
	"tariff" double precision NOT NULL,
	"declared_available" boolean DEFAULT true,
	"fault" boolean DEFAULT false,
	"reported_dead_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "check_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"requested_by" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "closes" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"date" text NOT NULL,
	"duration_sec" integer NOT NULL,
	"user_id" text,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"editable_until" timestamp with time zone NOT NULL,
	"locked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "feed_days" (
	"outlet_id" text NOT NULL,
	"date" text NOT NULL,
	"sales_l" real NOT NULL,
	"tank_draw_l" real NOT NULL,
	"charger_fault" boolean DEFAULT false,
	CONSTRAINT "feed_days_outlet_id_date_pk" PRIMARY KEY("outlet_id","date")
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" text PRIMARY KEY NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"purge_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invites" (
	"code" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"dealer_role" text NOT NULL,
	"used_by" text
);
--> statement-breakpoint
CREATE TABLE "ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"tx_id" text NOT NULL,
	"account" text NOT NULL,
	"amount" integer NOT NULL,
	"reason" text NOT NULL,
	"ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"outlet_id" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"read" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nozzles" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"number" integer NOT NULL,
	"fuel" text NOT NULL,
	"tank" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" text PRIMARY KEY NOT NULL,
	"outlet_id" text NOT NULL,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"valid_to" text,
	"active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "otps" (
	"id" text PRIMARY KEY NOT NULL,
	"phone_hash" text NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outlets" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"pin" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"corridor" text,
	"open24" boolean DEFAULT false,
	"opens_at" text DEFAULT '06:00',
	"closes_at" text DEFAULT '22:00',
	"fuels" jsonb NOT NULL,
	"profile" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"out_of_service" boolean DEFAULT false,
	"oos_at" timestamp with time zone,
	"dealer_name" text,
	"feed_last_seen" timestamp with time zone,
	"hidden" boolean DEFAULT false,
	CONSTRAINT "outlets_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "people_planet" (
	"outlet_id" text NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	"tier" text NOT NULL,
	CONSTRAINT "people_planet_outlet_id_key_pk" PRIMARY KEY("outlet_id","key")
);
--> statement-breakpoint
CREATE TABLE "prices" (
	"outlet_id" text NOT NULL,
	"fuel" text NOT NULL,
	"price" double precision NOT NULL,
	"as_of" timestamp with time zone NOT NULL,
	"source" text DEFAULT 'sample',
	CONSTRAINT "prices_outlet_id_fuel_pk" PRIMARY KEY("outlet_id","fuel")
);
--> statement-breakpoint
CREATE TABLE "proof_events" (
	"id" text PRIMARY KEY NOT NULL,
	"nozzle_id" text NOT NULL,
	"outlet_id" text NOT NULL,
	"kind" text NOT NULL,
	"date" text NOT NULL,
	"ml_off" real,
	"expires" text,
	"ref" text
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "readings" (
	"id" text PRIMARY KEY NOT NULL,
	"nozzle_id" text NOT NULL,
	"outlet_id" text NOT NULL,
	"date" text NOT NULL,
	"short" real NOT NULL,
	"source" text DEFAULT 'crew'
);
--> statement-breakpoint
CREATE TABLE "redemptions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"voucher_id" text NOT NULL,
	"code" text NOT NULL,
	"cost" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"outlet_id" text NOT NULL,
	"kind" text NOT NULL,
	"text" text,
	"nozzle" integer,
	"file_id" text,
	"status" text DEFAULT 'open' NOT NULL,
	"moderation" text DEFAULT 'ok' NOT NULL,
	"reply" text,
	"replied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"csrf" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stamps" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"outlet_id" text NOT NULL,
	"date" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "status_toggles" (
	"outlet_id" text NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "status_toggles_outlet_id_key_pk" PRIMARY KEY("outlet_id","key")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"role" text DEFAULT 'customer' NOT NULL,
	"name" text,
	"phone_hash" text,
	"phone_enc" text,
	"email" text,
	"password_hash" text,
	"city" text,
	"consent_version" text,
	"consent_at" timestamp with time zone,
	"adult" boolean DEFAULT false,
	"lang" text DEFAULT 'en',
	"outlet_id" text,
	"dealer_role" text,
	"is_demo" boolean DEFAULT false,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" text PRIMARY KEY NOT NULL,
	"alert_id" text,
	"outlet_id" text NOT NULL,
	"officer_id" text,
	"status" text DEFAULT 'assigned' NOT NULL,
	"random" boolean DEFAULT false,
	"scheduled_for" text,
	"checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"outcome" text,
	"findings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "vouchers" (
	"id" text PRIMARY KEY NOT NULL,
	"brand" text NOT NULL,
	"title" text NOT NULL,
	"cost" integer NOT NULL,
	"stock" integer NOT NULL,
	"active" boolean DEFAULT true
);
--> statement-breakpoint
CREATE INDEX "alerts_o" ON "alerts" USING btree ("outlet_id");--> statement-breakpoint
CREATE INDEX "av_o" ON "amenity_votes" USING btree ("outlet_id","key");--> statement-breakpoint
CREATE INDEX "bills_user" ON "bills" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "bills_hash" ON "bills" USING btree ("image_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "closes_outlet_date" ON "closes" USING btree ("outlet_id","date");--> statement-breakpoint
CREATE INDEX "ledger_acc" ON "ledger" USING btree ("account");--> statement-breakpoint
CREATE INDEX "nozzles_outlet" ON "nozzles" USING btree ("outlet_id");--> statement-breakpoint
CREATE INDEX "pe_nozzle" ON "proof_events" USING btree ("nozzle_id");--> statement-breakpoint
CREATE INDEX "rd_nozzle" ON "readings" USING btree ("nozzle_id","date");--> statement-breakpoint
CREATE INDEX "rep_o" ON "reports" USING btree ("outlet_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stamp_u" ON "stamps" USING btree ("user_id","outlet_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_hash" ON "users" USING btree ("phone_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email" ON "users" USING btree ("email");