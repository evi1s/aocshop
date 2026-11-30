-- CreateTable: Merchant (外部商户表)
CREATE TABLE "Merchant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "apiSecret" TEXT NOT NULL,
    "notifyUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable: ExternalOrder (外部订单表)
CREATE TABLE "ExternalOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchantId" TEXT NOT NULL,
    "merchantOrderNo" TEXT NOT NULL,
    "gatewayOrderNo" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "productName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "paymentChannel" TEXT,
    "paymentOrderNo" TEXT,
    "notifyUrl" TEXT NOT NULL,
    "returnUrl" TEXT NOT NULL,
    "clientIp" TEXT,
    "notifyStatus" TEXT NOT NULL DEFAULT 'pending',
    "notifyCount" INTEGER NOT NULL DEFAULT 0,
    "lastNotifyAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    "expiredAt" DATETIME,
    CONSTRAINT "ExternalOrder_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable: PaymentToken (支付令牌表)
CREATE TABLE "PaymentToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "gatewayOrderNo" TEXT NOT NULL,
    "paymentUrl" TEXT NOT NULL,
    "expireAt" DATETIME NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Merchant_apiKey_key" ON "Merchant"("apiKey");
CREATE INDEX "Merchant_apiKey_idx" ON "Merchant"("apiKey");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalOrder_gatewayOrderNo_key" ON "ExternalOrder"("gatewayOrderNo");
CREATE INDEX "ExternalOrder_merchantId_merchantOrderNo_idx" ON "ExternalOrder"("merchantId", "merchantOrderNo");
CREATE INDEX "ExternalOrder_gatewayOrderNo_idx" ON "ExternalOrder"("gatewayOrderNo");
CREATE INDEX "ExternalOrder_status_createdAt_idx" ON "ExternalOrder"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentToken_token_key" ON "PaymentToken"("token");
CREATE INDEX "PaymentToken_token_expireAt_idx" ON "PaymentToken"("token", "expireAt");
