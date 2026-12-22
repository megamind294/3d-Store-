CREATE TABLE "RateLimitBucket" (
  "scope" TEXT NOT NULL,
  "identityHash" TEXT NOT NULL,
  "windowStart" TIMESTAMP(3) NOT NULL,
  "count" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("scope", "identityHash", "windowStart"),
  CONSTRAINT "RateLimitBucket_count_check" CHECK ("count" > 0)
);

CREATE INDEX "RateLimitBucket_expiresAt_idx" ON "RateLimitBucket"("expiresAt");
