-- Phone OTP login for existing accounts (WS2): expand-only. Adds the
-- nullable phone_verified_at marker and the hashed-code token table.
-- No drops, backfills, or NOT NULL columns; existing rows stay valid.
-- Column type follows the Prisma DateTime convention used by every other
-- migration in this repo (TIMESTAMP(3)) so `migrate dev` sees no drift.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "phone_verified_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "phone_login_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phone_login_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "phone_login_tokens_user_id_consumed_at_idx" ON "phone_login_tokens"("user_id", "consumed_at");

-- CreateIndex
CREATE INDEX "phone_login_tokens_expires_at_idx" ON "phone_login_tokens"("expires_at");

-- AddForeignKey
ALTER TABLE "phone_login_tokens" ADD CONSTRAINT "phone_login_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
