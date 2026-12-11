-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "tickets" INTEGER NOT NULL,
    "unit_price_paise" INTEGER NOT NULL,
    "total_price_paise" BIGINT NOT NULL,
    "booked_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "cancelled_at" TIMESTAMPTZ(6),

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bookings_user_id_booked_at_id_idx" ON "bookings"("user_id", "booked_at", "id");

-- CreateIndex
CREATE INDEX "bookings_event_id_status_idx" ON "bookings"("event_id", "status");

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Last line of defense for booking money and lifecycle consistency.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tickets_range_check"
  CHECK ("tickets" BETWEEN 1 AND 1000000);
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_unit_price_range_check"
  CHECK ("unit_price_paise" BETWEEN 0 AND 100000000);
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_total_price_check"
  CHECK ("total_price_paise" = "unit_price_paise"::bigint * "tickets");
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_status_cancelled_at_check"
  CHECK (
    ("status" = 'CONFIRMED' AND "cancelled_at" IS NULL) OR
    ("status" = 'CANCELLED' AND "cancelled_at" IS NOT NULL)
  );
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_cancelled_after_booked_check"
  CHECK ("cancelled_at" IS NULL OR "cancelled_at" >= "booked_at");
