/*
  Warnings:

  - A unique constraint covering the columns `[phone]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `order_items` ADD COLUMN `heightCm` INTEGER UNSIGNED NULL,
    ADD COLUMN `lengthCm` INTEGER UNSIGNED NULL,
    ADD COLUMN `warrantyDurationDays` INTEGER UNSIGNED NULL,
    ADD COLUMN `weightGrams` INTEGER UNSIGNED NULL,
    ADD COLUMN `widthCm` INTEGER UNSIGNED NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `destinationAreaId` VARCHAR(100) NULL,
    ADD COLUMN `destinationPostalCode` VARCHAR(10) NULL;

-- AlterTable
ALTER TABLE `products` ADD COLUMN `heightCm` INTEGER UNSIGNED NULL,
    ADD COLUMN `lengthCm` INTEGER UNSIGNED NULL,
    ADD COLUMN `warrantyDurationDays` INTEGER UNSIGNED NULL,
    ADD COLUMN `weightGrams` INTEGER UNSIGNED NULL,
    ADD COLUMN `widthCm` INTEGER UNSIGNED NULL;

-- CreateTable
CREATE TABLE `shipments` (
    `id` VARCHAR(30) NOT NULL,
    `orderId` VARCHAR(30) NOT NULL,
    `provider` ENUM('BITESHIP') NOT NULL DEFAULT 'BITESHIP',
    `providerOrderId` VARCHAR(191) NULL,
    `referenceId` VARCHAR(191) NOT NULL,
    `trackingId` VARCHAR(191) NULL,
    `waybillId` VARCHAR(100) NULL,
    `courierCompany` VARCHAR(60) NOT NULL,
    `courierType` VARCHAR(100) NOT NULL,
    `courierName` VARCHAR(100) NULL,
    `courierServiceName` VARCHAR(120) NULL,
    `shippingCost` DECIMAL(15, 2) NOT NULL,
    `insuranceCost` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `status` ENUM('PENDING', 'BOOKED', 'PICKUP_SCHEDULED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'RETURNED', 'CANCELLED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `providerStatus` VARCHAR(80) NULL,
    `trackingUrl` VARCHAR(1000) NULL,
    `labelUrl` VARCHAR(1000) NULL,
    `driverName` VARCHAR(100) NULL,
    `driverPhone` VARCHAR(32) NULL,
    `driverPhotoUrl` VARCHAR(1000) NULL,
    `driverPlateNumber` VARCHAR(30) NULL,
    `originSnapshot` JSON NULL,
    `destinationSnapshot` JSON NULL,
    `metadata` JSON NULL,
    `bookedAt` DATETIME(3) NULL,
    `pickedUpAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `lastTrackedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `shipments_orderId_createdAt_idx`(`orderId`, `createdAt`),
    INDEX `shipments_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `shipments_waybillId_idx`(`waybillId`),
    INDEX `shipments_courierCompany_idx`(`courierCompany`),
    UNIQUE INDEX `shipments_provider_providerOrderId_key`(`provider`, `providerOrderId`),
    UNIQUE INDEX `shipments_provider_referenceId_key`(`provider`, `referenceId`),
    UNIQUE INDEX `shipments_provider_trackingId_key`(`provider`, `trackingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shipment_histories` (
    `id` VARCHAR(30) NOT NULL,
    `pengirimanId` VARCHAR(30) NOT NULL,
    `status` ENUM('PENDING', 'BOOKED', 'PICKUP_SCHEDULED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'RETURNED', 'CANCELLED', 'FAILED') NOT NULL,
    `providerStatus` VARCHAR(80) NULL,
    `description` TEXT NOT NULL,
    `location` VARCHAR(255) NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `shipment_histories_pengirimanId_occurredAt_idx`(`pengirimanId`, `occurredAt`),
    INDEX `shipment_histories_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `biteship_webhook_deliveries` (
    `id` VARCHAR(30) NOT NULL,
    `deliveryId` VARCHAR(191) NOT NULL,
    `event` VARCHAR(50) NOT NULL,
    `status` ENUM('PROCESSING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PROCESSING',
    `attempt` INTEGER NOT NULL DEFAULT 1,
    `errorMessage` VARCHAR(500) NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `biteship_webhook_deliveries_deliveryId_key`(`deliveryId`),
    INDEX `biteship_webhook_deliveries_status_updatedAt_idx`(`status`, `updatedAt`),
    INDEX `biteship_webhook_deliveries_event_createdAt_idx`(`event`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `warranty_units` (
    `id` VARCHAR(30) NOT NULL,
    `orderItemId` VARCHAR(30) NOT NULL,
    `serialNumber` VARCHAR(100) NULL,
    `status` ENUM('PENDING_REGISTRATION', 'ACTIVE', 'REPLACED', 'VOIDED') NOT NULL DEFAULT 'PENDING_REGISTRATION',
    `warrantyStartsAt` DATETIME(3) NULL,
    `warrantyEndsAt` DATETIME(3) NULL,
    `registeredAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `warranty_units_serialNumber_key`(`serialNumber`),
    INDEX `warranty_units_orderItemId_idx`(`orderItemId`),
    INDEX `warranty_units_status_idx`(`status`),
    INDEX `warranty_units_warrantyEndsAt_idx`(`warrantyEndsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `warranty_claims` (
    `id` VARCHAR(30) NOT NULL,
    `claimNumber` VARCHAR(40) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `orderId` VARCHAR(30) NOT NULL,
    `warrantyUnitId` VARCHAR(30) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `issueCategory` VARCHAR(100) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `status` ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITING_FOR_PRODUCT', 'PRODUCT_RECEIVED', 'IN_REPAIR', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'SUBMITTED',
    `customerNote` TEXT NULL,
    `adminNote` TEXT NULL,
    `rejectionReason` TEXT NULL,
    `resolution` ENUM('REPAIRED', 'REPLACED', 'NO_DEFECT_FOUND', 'OTHER') NULL,
    `reviewedById` VARCHAR(30) NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `warranty_claims_claimNumber_key`(`claimNumber`),
    INDEX `warranty_claims_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `warranty_claims_orderId_idx`(`orderId`),
    INDEX `warranty_claims_warrantyUnitId_idx`(`warrantyUnitId`),
    INDEX `warranty_claims_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `warranty_claims_reviewedById_idx`(`reviewedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `warranty_claim_attachments` (
    `id` VARCHAR(30) NOT NULL,
    `claimId` VARCHAR(30) NOT NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `publicUrl` VARCHAR(1000) NOT NULL,
    `originalName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `sizeBytes` INTEGER UNSIGNED NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `warranty_claim_attachments_storageKey_key`(`storageKey`),
    INDEX `warranty_claim_attachments_claimId_idx`(`claimId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `newsletter_subscribers` (
    `id` VARCHAR(30) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `consented_at` DATETIME(3) NOT NULL,
    `consent_version` VARCHAR(40) NOT NULL,
    `source` VARCHAR(80) NULL,
    `subscribed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `unsubscribed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `newsletter_subscribers_email_key`(`email`),
    INDEX `newsletter_subscribers_is_active_subscribed_at_idx`(`is_active`, `subscribed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `addresses` (
    `id` VARCHAR(30) NOT NULL,
    `user_id` VARCHAR(30) NOT NULL,
    `label` VARCHAR(60) NOT NULL,
    `recipient_name` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(32) NOT NULL,
    `province` VARCHAR(100) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `district` VARCHAR(100) NULL,
    `village` VARCHAR(100) NULL,
    `postal_code` VARCHAR(10) NOT NULL,
    `address_line` VARCHAR(500) NOT NULL,
    `delivery_note` VARCHAR(500) NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `biteship_area_id` VARCHAR(100) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `addresses_user_id_is_default_idx`(`user_id`, `is_default`),
    INDEX `addresses_biteship_area_id_idx`(`biteship_area_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `promos` (
    `id` VARCHAR(30) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `discountType` ENUM('PERCENTAGE', 'FIXED') NOT NULL,
    `discountValue` DECIMAL(15, 2) NOT NULL,
    `minPurchase` DECIMAL(15, 2) NOT NULL DEFAULT 0,
    `maxDiscount` DECIMAL(15, 2) NULL,
    `maxUsage` INTEGER UNSIGNED NULL,
    `usedCount` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NOT NULL,
    `imageUrl` VARCHAR(500) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `promos_code_key`(`code`),
    INDEX `promos_isActive_startsAt_endsAt_idx`(`isActive`, `startsAt`, `endsAt`),
    INDEX `promos_endsAt_idx`(`endsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `orders_destinationAreaId_idx` ON `orders`(`destinationAreaId`);

-- CreateIndex
CREATE UNIQUE INDEX `users_phone_key` ON `users`(`phone`);

-- AddForeignKey
ALTER TABLE `shipments` ADD CONSTRAINT `shipments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shipment_histories` ADD CONSTRAINT `shipment_histories_pengirimanId_fkey` FOREIGN KEY (`pengirimanId`) REFERENCES `shipments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warranty_units` ADD CONSTRAINT `warranty_units_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warranty_claims` ADD CONSTRAINT `warranty_claims_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warranty_claims` ADD CONSTRAINT `warranty_claims_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warranty_claims` ADD CONSTRAINT `warranty_claims_warrantyUnitId_fkey` FOREIGN KEY (`warrantyUnitId`) REFERENCES `warranty_units`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warranty_claims` ADD CONSTRAINT `warranty_claims_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `warranty_claim_attachments` ADD CONSTRAINT `warranty_claim_attachments_claimId_fkey` FOREIGN KEY (`claimId`) REFERENCES `warranty_claims`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `addresses` ADD CONSTRAINT `addresses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
