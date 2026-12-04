/*
  Warnings:

  - A unique constraint covering the columns `[returnRequestItemId]` on the table `stock_movements` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `payments` MODIFY `status` ENUM('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'PARTIALLY_REFUNDED', 'REFUNDED') NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE `stock_movements` ADD COLUMN `returnRequestItemId` VARCHAR(30) NULL;

-- CreateTable
CREATE TABLE `qris_configurations` (
    `id` VARCHAR(30) NOT NULL DEFAULT 'utama',
    `merchantName` VARCHAR(120) NOT NULL,
    `providerName` VARCHAR(100) NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `publicUrl` VARCHAR(1000) NOT NULL,
    `originalName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `sizeBytes` INTEGER UNSIGNED NOT NULL,
    `instructions` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdById` VARCHAR(30) NULL,
    `updatedById` VARCHAR(30) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `qris_configurations_storageKey_key`(`storageKey`),
    INDEX `qris_configurations_isActive_idx`(`isActive`),
    INDEX `qris_configurations_createdById_idx`(`createdById`),
    INDEX `qris_configurations_updatedById_updatedAt_idx`(`updatedById`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `faqs` (
    `id` VARCHAR(30) NOT NULL,
    `question` VARCHAR(500) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `answer` LONGTEXT NOT NULL,
    `category` VARCHAR(100) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `createdById` VARCHAR(30) NULL,
    `updatedById` VARCHAR(30) NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `faqs_slug_key`(`slug`),
    INDEX `faqs_status_sortOrder_idx`(`status`, `sortOrder`),
    INDEX `faqs_category_status_idx`(`category`, `status`),
    INDEX `faqs_publishedAt_idx`(`publishedAt`),
    INDEX `faqs_createdById_idx`(`createdById`),
    INDEX `faqs_updatedById_idx`(`updatedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_requests` (
    `id` VARCHAR(30) NOT NULL,
    `returnNumber` VARCHAR(40) NOT NULL,
    `orderId` VARCHAR(30) NOT NULL,
    `userId` VARCHAR(30) NOT NULL,
    `requestType` ENUM('RETURN_AND_REFUND', 'REFUND_ONLY') NOT NULL,
    `status` ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITING_FOR_ITEM', 'ITEM_RECEIVED', 'INSPECTING', 'REFUND_PROCESSING', 'REFUND_FAILED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'SUBMITTED',
    `reason` ENUM('DAMAGED', 'DEFECTIVE', 'WRONG_ITEM', 'INCOMPLETE_ORDER', 'NOT_AS_DESCRIBED', 'OTHER') NOT NULL,
    `description` LONGTEXT NOT NULL,
    `requestedRefundAmount` DECIMAL(15, 2) NOT NULL,
    `approvedRefundAmount` DECIMAL(15, 2) NULL,
    `returnCourier` VARCHAR(100) NULL,
    `returnTrackingNumber` VARCHAR(191) NULL,
    `adminNote` TEXT NULL,
    `rejectionReason` TEXT NULL,
    `reviewedById` VARCHAR(30) NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,
    `approvedAt` DATETIME(3) NULL,
    `itemReceivedAt` DATETIME(3) NULL,
    `inspectedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `return_requests_returnNumber_key`(`returnNumber`),
    INDEX `return_requests_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `return_requests_orderId_createdAt_idx`(`orderId`, `createdAt`),
    INDEX `return_requests_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `return_requests_reviewedById_idx`(`reviewedById`),
    INDEX `return_requests_requestType_createdAt_idx`(`requestType`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_request_items` (
    `id` VARCHAR(30) NOT NULL,
    `returnRequestId` VARCHAR(30) NOT NULL,
    `orderItemId` VARCHAR(30) NOT NULL,
    `quantity` INTEGER UNSIGNED NOT NULL,
    `requestedRefundAmount` DECIMAL(15, 2) NOT NULL,
    `approvedRefundAmount` DECIMAL(15, 2) NULL,
    `receivedQuantity` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `restockQuantity` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `damagedQuantity` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `condition` ENUM('SEALED', 'GOOD', 'DAMAGED', 'DEFECTIVE', 'INCOMPLETE', 'UNSELLABLE') NULL,
    `inspectionNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `return_request_items_orderItemId_idx`(`orderItemId`),
    UNIQUE INDEX `return_request_items_returnRequestId_orderItemId_key`(`returnRequestId`, `orderItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_request_attachments` (
    `id` VARCHAR(30) NOT NULL,
    `returnRequestId` VARCHAR(30) NOT NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `publicUrl` VARCHAR(1000) NOT NULL,
    `originalName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `sizeBytes` INTEGER UNSIGNED NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `return_request_attachments_storageKey_key`(`storageKey`),
    INDEX `return_request_attachments_returnRequestId_idx`(`returnRequestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_request_histories` (
    `id` VARCHAR(30) NOT NULL,
    `returnRequestId` VARCHAR(30) NOT NULL,
    `fromStatus` ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITING_FOR_ITEM', 'ITEM_RECEIVED', 'INSPECTING', 'REFUND_PROCESSING', 'REFUND_FAILED', 'COMPLETED', 'CANCELLED') NULL,
    `toStatus` ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITING_FOR_ITEM', 'ITEM_RECEIVED', 'INSPECTING', 'REFUND_PROCESSING', 'REFUND_FAILED', 'COMPLETED', 'CANCELLED') NOT NULL,
    `note` TEXT NULL,
    `changedById` VARCHAR(30) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `return_request_histories_returnRequestId_createdAt_idx`(`returnRequestId`, `createdAt`),
    INDEX `return_request_histories_changedById_idx`(`changedById`),
    INDEX `return_request_histories_toStatus_createdAt_idx`(`toStatus`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refunds` (
    `id` VARCHAR(30) NOT NULL,
    `refundNumber` VARCHAR(40) NOT NULL,
    `returnRequestId` VARCHAR(30) NOT NULL,
    `paymentId` VARCHAR(30) NOT NULL,
    `amount` DECIMAL(15, 2) NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `providerReference` VARCHAR(191) NULL,
    `method` VARCHAR(50) NULL,
    `reason` TEXT NULL,
    `failureReason` TEXT NULL,
    `processedById` VARCHAR(30) NULL,
    `processedAt` DATETIME(3) NULL,
    `failedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `refunds_refundNumber_key`(`refundNumber`),
    UNIQUE INDEX `refunds_providerReference_key`(`providerReference`),
    INDEX `refunds_returnRequestId_createdAt_idx`(`returnRequestId`, `createdAt`),
    INDEX `refunds_paymentId_status_idx`(`paymentId`, `status`),
    INDEX `refunds_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `refunds_processedById_idx`(`processedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `stock_movements_returnRequestItemId_key` ON `stock_movements`(`returnRequestItemId`);

-- AddForeignKey
ALTER TABLE `qris_configurations` ADD CONSTRAINT `qris_configurations_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `qris_configurations` ADD CONSTRAINT `qris_configurations_updatedById_fkey` FOREIGN KEY (`updatedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `faqs` ADD CONSTRAINT `faqs_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `faqs` ADD CONSTRAINT `faqs_updatedById_fkey` FOREIGN KEY (`updatedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_items` ADD CONSTRAINT `return_request_items_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `return_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_items` ADD CONSTRAINT `return_request_items_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_attachments` ADD CONSTRAINT `return_request_attachments_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `return_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_histories` ADD CONSTRAINT `return_request_histories_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `return_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_histories` ADD CONSTRAINT `return_request_histories_changedById_fkey` FOREIGN KEY (`changedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `return_requests`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_processedById_fkey` FOREIGN KEY (`processedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_returnRequestItemId_fkey` FOREIGN KEY (`returnRequestItemId`) REFERENCES `return_request_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
