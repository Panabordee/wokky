ALTER TABLE "HelpRequest" ADD COLUMN "responsePlan" TEXT,
  ADD COLUMN "expectedResolutionAt" TIMESTAMP(3);

CREATE TABLE "HelpRequestUpdate" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "status" "HelpRequestStatus" NOT NULL,
  "note" TEXT NOT NULL,
  "expectedResolutionAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HelpRequestUpdate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "HelpRequestUpdate_requestId_createdAt_idx" ON "HelpRequestUpdate"("requestId", "createdAt");
ALTER TABLE "HelpRequestUpdate" ADD CONSTRAINT "HelpRequestUpdate_requestId_fkey"
  FOREIGN KEY ("requestId") REFERENCES "HelpRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HelpRequestUpdate" ADD CONSTRAINT "HelpRequestUpdate_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
