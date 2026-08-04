export type UserRole = "student" | "parent";

export type Grade = 7 | 8 | 9 | 10 | 11 | 12;

export type SubjectId =
  | "math"
  | "science"
  | "physics"
  | "chemistry"
  | "persian"
  | "arabic"
  | "english";

export type UserProfile = {
  fullName: string;
  phone?: string;
  grade?: Grade;
  subjects: SubjectId[];
  /** Student-owned shareable code for parent linking (frontend mock). */
  inviteCode?: string;
  /** Parent-entered code that links to a child account. */
  childInviteCode?: string;
  completed: boolean;
};

export type User = {
  id: string;
  email: string;
  role: UserRole;
  profile: UserProfile;
  createdAt: string;
};

export type Session = {
  token: string;
  refreshToken: string;
  expiresAt: number;
  user: User;
};

export type AuthCredentials = {
  email: string;
  password: string;
};

export type RegisterInput = AuthCredentials & {
  role: UserRole;
  fullName: string;
};

export type UpdateProfileInput = {
  fullName: string;
  phone?: string;
  grade?: Grade;
  subjects: SubjectId[];
  childInviteCode?: string;
};

export type AuthErrorCode =
  | "INVALID_CREDENTIALS"
  | "EMAIL_TAKEN"
  | "WEAK_PASSWORD"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "VALIDATION";

export class AuthError extends Error {
  code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

export const SUBJECTS: { id: SubjectId; label: string }[] = [
  { id: "math", label: "ریاضی" },
  { id: "science", label: "علوم" },
  { id: "physics", label: "فیزیک" },
  { id: "chemistry", label: "شیمی" },
  { id: "persian", label: "فارسی" },
  { id: "arabic", label: "عربی" },
  { id: "english", label: "انگلیسی" },
];

export const GRADES: { value: Grade; label: string }[] = [
  { value: 7, label: "پایه هفتم" },
  { value: 8, label: "پایه هشتم" },
  { value: 9, label: "پایه نهم" },
  { value: 10, label: "پایه دهم" },
  { value: 11, label: "پایه یازدهم" },
  { value: 12, label: "پایه دوازدهم" },
];
