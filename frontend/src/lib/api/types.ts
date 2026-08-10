import type {
  AcademicTrack,
  Grade,
  SubjectId,
  User,
  UserRole,
} from "@/lib/auth/types";

/** Backend `/me` and auth `user` payload. */
export type ApiProfile = {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string | null;
  role: string;
  locale: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  student: {
    grade: number | null;
    track: string | null;
    subjects: string[];
    inviteCode: string | null;
    schoolName: string | null;
    birthYear: number | null;
    completed: boolean;
  } | null;
  parent: {
    completed: boolean;
    linkedChildrenCount: number;
  } | null;
};

export type ApiChildSummary = {
  id: string;
  fullName: string | null;
  email: string | null;
  grade: number | null;
  track: string | null;
  subjects: string[];
  inviteCode: string | null;
  relation: string;
  verifiedAt: string | null;
  linkedAt: string;
};

export type AuthTokensResponse = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: ApiProfile;
};

export function mapApiProfileToUser(profile: ApiProfile): User {
  const role: UserRole = profile.role === "parent" ? "parent" : "student";
  const completed =
    role === "student"
      ? Boolean(profile.student?.completed)
      : Boolean(profile.parent?.completed);

  return {
    id: profile.id,
    email: profile.email ?? "",
    role,
    createdAt: profile.createdAt,
    profile: {
      fullName: profile.fullName ?? "",
      phone: profile.phone ?? undefined,
      grade: (profile.student?.grade ?? undefined) as Grade | undefined,
      track: (profile.student?.track ?? undefined) as AcademicTrack | undefined,
      subjects: (profile.student?.subjects ?? []) as SubjectId[],
      inviteCode: profile.student?.inviteCode ?? undefined,
      completed,
    },
  };
}

export function mapChildToUser(child: ApiChildSummary): User {
  return {
    id: child.id,
    email: child.email ?? "",
    role: "student",
    createdAt: child.linkedAt,
    profile: {
      fullName: child.fullName ?? "",
      grade: (child.grade ?? undefined) as Grade | undefined,
      track: (child.track ?? undefined) as AcademicTrack | undefined,
      subjects: (child.subjects ?? []) as SubjectId[],
      inviteCode: child.inviteCode ?? undefined,
      completed: true,
    },
  };
}
