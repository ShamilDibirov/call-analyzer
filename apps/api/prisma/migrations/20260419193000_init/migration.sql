-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AnalysisJobStatus" AS ENUM ('PENDING', 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ResolutionStatus" AS ENUM ('resolved', 'partially_resolved', 'unresolved', 'unknown');

-- CreateEnum
CREATE TYPE "AnchorSetMode" AS ENUM ('FULL_11', 'THREE_BUCKET');

-- CreateEnum
CREATE TYPE "NpsBucket" AS ENUM ('DETRACTOR', 'PASSIVE', 'PROMOTER');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recording" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "filename" TEXT NOT NULL,
    "originalFilename" TEXT,
    "mimeType" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "storageUrl" TEXT NOT NULL,
    "durationMs" INTEGER,
    "metadata" JSONB,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Recording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalysisJob" (
    "id" TEXT NOT NULL,
    "recordingId" TEXT NOT NULL,
    "status" "AnalysisJobStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AnalysisJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transcript" (
    "id" TEXT NOT NULL,
    "recordingId" TEXT NOT NULL,
    "analysisJobId" TEXT NOT NULL,
    "fullText" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "language" TEXT,
    "quality" DOUBLE PRECISION,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Transcript_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TranscriptSegment" (
    "id" TEXT NOT NULL,
    "transcriptId" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "startMs" INTEGER,
    "endMs" INTEGER,
    "text" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    CONSTRAINT "TranscriptSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackExtraction" (
    "id" TEXT NOT NULL,
    "analysisJobId" TEXT NOT NULL,
    "customerFeedbackText" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "customerIssue" TEXT,
    "positives" JSONB NOT NULL,
    "negatives" JSONB NOT NULL,
    "reasons" JSONB NOT NULL,
    "resolutionStatus" "ResolutionStatus" NOT NULL,
    "sentiment" JSONB NOT NULL,
    "confidenceNotes" JSONB,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FeedbackExtraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NpsPrediction" (
    "id" TEXT NOT NULL,
    "analysisJobId" TEXT NOT NULL,
    "expectedScore" DOUBLE PRECISION NOT NULL,
    "distribution010" JSONB NOT NULL,
    "classDistribution" JSONB NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "uncertaintyNotes" JSONB NOT NULL,
    "rawSimilarities" JSONB NOT NULL,
    "calibration" JSONB,
    "scoringMode" TEXT NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "anchorSetVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NpsPrediction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnchorSet" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "description" TEXT,
    "mode" "AnchorSetMode" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.35,
    "smoothing" DOUBLE PRECISION NOT NULL DEFAULT 0.02,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AnchorSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnchorStatement" (
    "id" TEXT NOT NULL,
    "anchorSetId" TEXT NOT NULL,
    "score" INTEGER,
    "bucket" "NpsBucket",
    "text" TEXT NOT NULL,
    "paraphraseGroup" TEXT,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "embedding" JSONB,
    "embeddingModel" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AnchorStatement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "analysisJobId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Recording_uploadedAt_idx" ON "Recording"("uploadedAt");

-- CreateIndex
CREATE INDEX "AnalysisJob_recordingId_idx" ON "AnalysisJob"("recordingId");

-- CreateIndex
CREATE INDEX "AnalysisJob_status_idx" ON "AnalysisJob"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Transcript_analysisJobId_key" ON "Transcript"("analysisJobId");

-- CreateIndex
CREATE INDEX "Transcript_recordingId_idx" ON "Transcript"("recordingId");

-- CreateIndex
CREATE INDEX "TranscriptSegment_transcriptId_order_idx" ON "TranscriptSegment"("transcriptId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "FeedbackExtraction_analysisJobId_key" ON "FeedbackExtraction"("analysisJobId");

-- CreateIndex
CREATE UNIQUE INDEX "NpsPrediction_analysisJobId_key" ON "NpsPrediction"("analysisJobId");

-- CreateIndex
CREATE INDEX "AnchorSet_mode_active_idx" ON "AnchorSet"("mode", "active");

-- CreateIndex
CREATE UNIQUE INDEX "AnchorSet_name_version_key" ON "AnchorSet"("name", "version");

-- CreateIndex
CREATE INDEX "AnchorStatement_anchorSetId_score_idx" ON "AnchorStatement"("anchorSetId", "score");

-- CreateIndex
CREATE INDEX "AnchorStatement_anchorSetId_bucket_idx" ON "AnchorStatement"("anchorSetId", "bucket");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_analysisJobId_idx" ON "AuditLog"("analysisJobId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Recording" ADD CONSTRAINT "Recording_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalysisJob" ADD CONSTRAINT "AnalysisJob_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "Recording"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transcript" ADD CONSTRAINT "Transcript_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "Recording"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transcript" ADD CONSTRAINT "Transcript_analysisJobId_fkey" FOREIGN KEY ("analysisJobId") REFERENCES "AnalysisJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TranscriptSegment" ADD CONSTRAINT "TranscriptSegment_transcriptId_fkey" FOREIGN KEY ("transcriptId") REFERENCES "Transcript"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackExtraction" ADD CONSTRAINT "FeedbackExtraction_analysisJobId_fkey" FOREIGN KEY ("analysisJobId") REFERENCES "AnalysisJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NpsPrediction" ADD CONSTRAINT "NpsPrediction_analysisJobId_fkey" FOREIGN KEY ("analysisJobId") REFERENCES "AnalysisJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnchorStatement" ADD CONSTRAINT "AnchorStatement_anchorSetId_fkey" FOREIGN KEY ("anchorSetId") REFERENCES "AnchorSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_analysisJobId_fkey" FOREIGN KEY ("analysisJobId") REFERENCES "AnalysisJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
