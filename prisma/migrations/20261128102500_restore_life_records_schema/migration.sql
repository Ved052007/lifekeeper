-- Reconcile the replayed migration history with the existing Prisma data model.
-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('UPCOMING', 'DUE_SOON', 'OVERDUE', 'COMPLETED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ReminderPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "LifeCategory" AS ENUM ('INSURANCE', 'HEALTH_MEDICAL', 'LEGAL_ESTATE', 'TAXES_FINANCE', 'FAMILY_IDENTITY', 'PROPERTY_VEHICLE', 'RECEIPTS_WARRANTIES', 'EMPLOYMENT_CAREER', 'PERSONAL');

-- CreateEnum
CREATE TYPE "BillingFrequency" AS ENUM ('WEEKLY', 'BIWEEKLY', 'MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'ONE_TIME');

-- CreateEnum
CREATE TYPE "PersonalSubscriptionStatus" AS ENUM ('ACTIVE', 'TRIAL', 'PAUSED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BillPaymentStatus" AS ENUM ('UPCOMING', 'DUE_SOON', 'PAID', 'OVERDUE', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DocumentType" ADD VALUE 'INSURANCE';
ALTER TYPE "DocumentType" ADD VALUE 'HEALTH_MEDICAL';
ALTER TYPE "DocumentType" ADD VALUE 'LEGAL_ESTATE';
ALTER TYPE "DocumentType" ADD VALUE 'TAXES_FINANCE';
ALTER TYPE "DocumentType" ADD VALUE 'FAMILY_IDENTITY';
ALTER TYPE "DocumentType" ADD VALUE 'PROPERTY_VEHICLE';
ALTER TYPE "DocumentType" ADD VALUE 'RECEIPTS_WARRANTIES';
ALTER TYPE "DocumentType" ADD VALUE 'EMPLOYMENT_CAREER';

-- AlterTable
ALTER TABLE "documents" ADD COLUMN     "assetId" TEXT;

-- CreateTable
CREATE TABLE "personal_subscriptions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "billingFrequency" "BillingFrequency" NOT NULL DEFAULT 'MONTHLY',
    "nextPaymentDate" TIMESTAMP(3),
    "startDate" TIMESTAMP(3),
    "status" "PersonalSubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_bills" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "dueDate" TIMESTAMP(3) NOT NULL,
    "billingFrequency" "BillingFrequency" NOT NULL DEFAULT 'MONTHLY',
    "paymentStatus" "BillPaymentStatus" NOT NULL DEFAULT 'UPCOMING',
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_warranties" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "manufacturer" TEXT,
    "purchaseDate" TIMESTAMP(3),
    "warrantyDuration" TEXT,
    "expirationDate" TIMESTAMP(3),
    "receiptDocumentId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_warranties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "life_reminders" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "documentId" TEXT,
    "assetId" TEXT,
    "subscriptionId" TEXT,
    "billId" TEXT,
    "warrantyId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" "LifeCategory" NOT NULL DEFAULT 'PERSONAL',
    "dueDate" TIMESTAMP(3) NOT NULL,
    "reminderDate" TIMESTAMP(3),
    "reminderLeadDays" INTEGER NOT NULL DEFAULT 7,
    "reminderChannels" JSONB,
    "status" "ReminderStatus" NOT NULL DEFAULT 'UPCOMING',
    "priority" "ReminderPriority" NOT NULL DEFAULT 'MEDIUM',
    "isRecurring" BOOLEAN NOT NULL DEFAULT false,
    "recurrenceRule" TEXT,
    "extractedMetadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "life_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "life_assets" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "LifeCategory" NOT NULL,
    "description" TEXT,
    "identifier" TEXT,
    "purchaseDate" TIMESTAMP(3),
    "purchasePrice" DOUBLE PRECISION,
    "estimatedValue" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "warrantyId" TEXT,
    "receiptDocumentId" TEXT,
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "life_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "life_profiles" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "householdData" JSONB,
    "emergencyData" JSONB,
    "notificationChannels" JSONB,
    "primaryCurrency" TEXT NOT NULL DEFAULT 'USD',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "life_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_PersonalSubscriptionDocuments" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PersonalSubscriptionDocuments_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_PersonalBillDocuments" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PersonalBillDocuments_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "personal_subscriptions_organizationId_userId_idx" ON "personal_subscriptions"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "personal_subscriptions_organizationId_status_idx" ON "personal_subscriptions"("organizationId", "status");

-- CreateIndex
CREATE INDEX "personal_subscriptions_organizationId_nextPaymentDate_idx" ON "personal_subscriptions"("organizationId", "nextPaymentDate");

-- CreateIndex
CREATE INDEX "personal_bills_organizationId_userId_idx" ON "personal_bills"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "personal_bills_organizationId_paymentStatus_idx" ON "personal_bills"("organizationId", "paymentStatus");

-- CreateIndex
CREATE INDEX "personal_bills_organizationId_dueDate_idx" ON "personal_bills"("organizationId", "dueDate");

-- CreateIndex
CREATE INDEX "personal_warranties_organizationId_userId_idx" ON "personal_warranties"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "personal_warranties_organizationId_expirationDate_idx" ON "personal_warranties"("organizationId", "expirationDate");

-- CreateIndex
CREATE INDEX "personal_warranties_receiptDocumentId_idx" ON "personal_warranties"("receiptDocumentId");

-- CreateIndex
CREATE INDEX "life_reminders_organizationId_userId_idx" ON "life_reminders"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "life_reminders_organizationId_dueDate_idx" ON "life_reminders"("organizationId", "dueDate");

-- CreateIndex
CREATE INDEX "life_reminders_organizationId_status_idx" ON "life_reminders"("organizationId", "status");

-- CreateIndex
CREATE INDEX "life_reminders_userId_status_dueDate_idx" ON "life_reminders"("userId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "life_reminders_subscriptionId_idx" ON "life_reminders"("subscriptionId");

-- CreateIndex
CREATE INDEX "life_reminders_billId_idx" ON "life_reminders"("billId");

-- CreateIndex
CREATE INDEX "life_reminders_warrantyId_idx" ON "life_reminders"("warrantyId");

-- CreateIndex
CREATE INDEX "life_assets_organizationId_userId_idx" ON "life_assets"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "life_assets_organizationId_category_idx" ON "life_assets"("organizationId", "category");

-- CreateIndex
CREATE INDEX "life_assets_warrantyId_idx" ON "life_assets"("warrantyId");

-- CreateIndex
CREATE INDEX "life_assets_receiptDocumentId_idx" ON "life_assets"("receiptDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "life_profiles_userId_key" ON "life_profiles"("userId");

-- CreateIndex
CREATE INDEX "life_profiles_organizationId_idx" ON "life_profiles"("organizationId");

-- CreateIndex
CREATE INDEX "_PersonalSubscriptionDocuments_B_index" ON "_PersonalSubscriptionDocuments"("B");

-- CreateIndex
CREATE INDEX "_PersonalBillDocuments_B_index" ON "_PersonalBillDocuments"("B");

-- CreateIndex
CREATE INDEX "documents_assetId_idx" ON "documents"("assetId");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "life_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_subscriptions" ADD CONSTRAINT "personal_subscriptions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_subscriptions" ADD CONSTRAINT "personal_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_bills" ADD CONSTRAINT "personal_bills_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_bills" ADD CONSTRAINT "personal_bills_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_warranties" ADD CONSTRAINT "personal_warranties_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_warranties" ADD CONSTRAINT "personal_warranties_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_warranties" ADD CONSTRAINT "personal_warranties_receiptDocumentId_fkey" FOREIGN KEY ("receiptDocumentId") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "life_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "personal_subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_billId_fkey" FOREIGN KEY ("billId") REFERENCES "personal_bills"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_reminders" ADD CONSTRAINT "life_reminders_warrantyId_fkey" FOREIGN KEY ("warrantyId") REFERENCES "personal_warranties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_assets" ADD CONSTRAINT "life_assets_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_assets" ADD CONSTRAINT "life_assets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_assets" ADD CONSTRAINT "life_assets_warrantyId_fkey" FOREIGN KEY ("warrantyId") REFERENCES "personal_warranties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_assets" ADD CONSTRAINT "life_assets_receiptDocumentId_fkey" FOREIGN KEY ("receiptDocumentId") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_profiles" ADD CONSTRAINT "life_profiles_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_profiles" ADD CONSTRAINT "life_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PersonalSubscriptionDocuments" ADD CONSTRAINT "_PersonalSubscriptionDocuments_A_fkey" FOREIGN KEY ("A") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PersonalSubscriptionDocuments" ADD CONSTRAINT "_PersonalSubscriptionDocuments_B_fkey" FOREIGN KEY ("B") REFERENCES "personal_subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PersonalBillDocuments" ADD CONSTRAINT "_PersonalBillDocuments_A_fkey" FOREIGN KEY ("A") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PersonalBillDocuments" ADD CONSTRAINT "_PersonalBillDocuments_B_fkey" FOREIGN KEY ("B") REFERENCES "personal_bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- These are server-owned application tables. Match the existing RLS boundary.
DO $$
DECLARE
  table_name text;
  role_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'personal_subscriptions', 'personal_bills', 'personal_warranties',
    'life_reminders', 'life_assets', 'life_profiles',
    '_PersonalSubscriptionDocuments', '_PersonalBillDocuments'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', table_name, role_name);
      END IF;
    END LOOP;
  END LOOP;
END $$;
