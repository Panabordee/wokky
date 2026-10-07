import type { DefaultSession } from "next-auth";
import type { OrgRole, YearLevel } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      orgRole: OrgRole;
      realOrgRole: OrgRole;
      viewAsUser: boolean;
      yearLevel: YearLevel | null;
      nickname: string | null;
      departmentIds: string[];
      projectIds: string[];
      registrationOpen: boolean;
      deleted: boolean;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    orgRole?: OrgRole;
    yearLevel?: YearLevel | null;
    nickname?: string | null;
    departmentIds?: string[];
    projectIds?: string[];
    registrationOpen?: boolean;
    deleted?: boolean;
  }
}
