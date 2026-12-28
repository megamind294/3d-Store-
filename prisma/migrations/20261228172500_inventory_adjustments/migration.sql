CREATE TABLE "InventoryAdjustment" (
  "id" TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "actorId" TEXT NOT NULL,
  "previousStock" INTEGER NOT NULL CHECK ("previousStock" >= 0),
  "delta" INTEGER NOT NULL CHECK ("delta" BETWEEN -10000 AND 10000 AND "delta" <> 0),
  "resultingStock" INTEGER NOT NULL CHECK ("resultingStock" >= 0),
  "reason" TEXT NOT NULL CHECK (char_length(btrim("reason")) BETWEEN 3 AND 240),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryAdjustment_stock_math_check"
    CHECK ("previousStock"::bigint + "delta" = "resultingStock")
);
CREATE INDEX "InventoryAdjustment_productId_createdAt_id_idx"
  ON "InventoryAdjustment"("productId", "createdAt", "id");
