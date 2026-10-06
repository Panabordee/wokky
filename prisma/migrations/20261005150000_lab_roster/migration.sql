CREATE TABLE "LabRosterMember" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "thaiName" TEXT NOT NULL,
  "nickname" TEXT NOT NULL,
  "yearLevel" "YearLevel" NOT NULL,
  "departmentNames" TEXT[] NOT NULL,
  "isYearHead" BOOLEAN NOT NULL DEFAULT false,
  "isLabHead" BOOLEAN NOT NULL DEFAULT false,
  "orgRole" "OrgRole" NOT NULL DEFAULT 'MEMBER',
  "userId" TEXT,
  CONSTRAINT "LabRosterMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LabRosterMember_name_key" ON "LabRosterMember"("name");
CREATE UNIQUE INDEX "LabRosterMember_userId_key" ON "LabRosterMember"("userId");
ALTER TABLE "LabRosterMember" ADD CONSTRAINT "LabRosterMember_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
