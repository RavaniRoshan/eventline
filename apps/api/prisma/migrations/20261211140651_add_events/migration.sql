-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "price_paise" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "seats_available" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "events_code_key" ON "events"("code");

-- CreateIndex
CREATE INDEX "events_starts_at_id_idx" ON "events"("starts_at", "id");

-- Last line of defense for the seat and money invariants.
ALTER TABLE "events" ADD CONSTRAINT "events_capacity_range_check"
  CHECK ("capacity" BETWEEN 0 AND 1000000);
ALTER TABLE "events" ADD CONSTRAINT "events_seats_available_range_check"
  CHECK ("seats_available" BETWEEN 0 AND "capacity");
ALTER TABLE "events" ADD CONSTRAINT "events_price_range_check"
  CHECK ("price_paise" BETWEEN 0 AND 100000000);
ALTER TABLE "events" ADD CONSTRAINT "events_code_format_check"
  CHECK ("code" = upper("code") AND "code" ~ '^[A-Z0-9-]{3,32}$');
ALTER TABLE "events" ADD CONSTRAINT "events_name_not_blank_check"
  CHECK (length(btrim("name")) > 0);
ALTER TABLE "events" ADD CONSTRAINT "events_venue_not_blank_check"
  CHECK (length(btrim("venue")) > 0);
ALTER TABLE "events" ADD CONSTRAINT "events_category_format_check"
  CHECK ("category" = lower("category") AND "category" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
