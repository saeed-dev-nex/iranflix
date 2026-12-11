import { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      username: string;
      email: string;
      role: string;
      avatar?: string;
      accessToken: string;
      name?: string | null;
      subscription?: {
        plan: string;
        startDate?: string;
        endDate?: string;
        isActive: boolean;
      };
      referralStats?: {
        windowInvites: number;
        earnedFreeDays: number;
      };
    } & DefaultSession['user'];
    error?: string;
  }

  interface User {
    id: string;
    username: string;
    email: string;
    role: string;
    avatar?: string;
    token: string;
    name?: string | null;
    subscription?: {
      plan: string;
      startDate?: string;
      endDate?: string;
      isActive: boolean;
    };
    referralStats?: {
      windowInvites: number;
      earnedFreeDays: number;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    username: string;
    email: string;
    role: string;
    accessToken: string;
    avatar?: string;
    name?: string;
    subscription?: {
      plan: string;
      startDate?: string;
      endDate?: string;
      isActive: boolean;
    };
    referralStats?: {
      windowInvites: number;
      earnedFreeDays: number;
    };
    tokenExpires?: number;
    error?: string;
  }
}
