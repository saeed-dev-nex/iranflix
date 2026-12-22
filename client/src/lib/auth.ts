import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import axios from 'axios';
import api from './axios';

/**
 * NextAuth Configuration Options
 *
 * Defines authentication providers (Google, Credentials), headers, callbacks,
 * and session strategies. usage in /app/api/auth/[...nextauth]/route.ts.
 */
// C1: never sign sessions with a known fallback secret. Fail loudly at
// startup in production when NEXTAUTH_SECRET is missing; middleware reads
// the same variable, so the two stay consistent.
if (process.env.NODE_ENV === 'production' && !process.env.NEXTAUTH_SECRET) {
  throw new Error(
    'NEXTAUTH_SECRET is not set. Refusing to start in production without it.'
  );
}

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    }),
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        phoneNumber: { label: 'Phone Number', type: 'text' },
        password: { label: 'Password', type: 'password' },
        otp: { label: 'OTP', type: 'text' },
        type: { label: 'Type', type: 'text' }, // 'login' or 'otp'
      },
      async authorize(credentials) {
        // Validation: Ensure credentials exist
        if (!credentials) return null;
        const { email, phoneNumber, password, otp, type } = credentials;

        try {
          let res;
          // Distinguish between OTP login and Standard Password login

          if (type === 'otp') {
            // Bale OTP identifies the user by mobile number instead of email.
            res = await api.post(
              '/auth/verify-otp',
              phoneNumber ? { phoneNumber, otp } : { email, otp }
            );
          } else {
            res = await api.post('/auth/login', { email, password });
          }

          if (!res.data?.success || !res.data?.token) {
            throw new Error('Backend Google sign-in exchange failed');
          }
          if (res.data && res.data.success) {
            const user = res.data.data;
            const token = res.data.token;
            return {
              id: user._id,
              username: user.username,
              name: user.firstName || user.username,
              email: user.email,
              role: user.role,
              avatar: user.avatar,
              token: token,
              subscription: user.subscription,
              referralStats: user.referralStats,
            };
          }
          return null;
        } catch (error: unknown) {
          let errorMessage = 'Authentication failed';

          if (axios.isAxiosError(error)) {
            errorMessage = error.response?.data?.message || error.message;
          } else if (error instanceof Error) {
            errorMessage = error.message;
          }

          throw new Error(errorMessage);
        }
      },
    }),
  ],
  callbacks: {
    /**
     * JWT Callback
     *
     * Called whenever a JSON Web Token is created (i.e. at sign in) or updated.
     * We use this to persist user data (id, role, etc.) from the backend into the JWT.
     */
    async jwt({ token, user, account }) {
      if (user) {
        // First sign in
        token.id = user.id;
        token.username = user.username;
        token.name = user.name || undefined;
        token.email = user.email;
        token.role = user.role;
        token.accessToken = user.token;
        token.avatar = user.avatar;
        token.subscription = user.subscription;
        token.referralStats = user.referralStats;

        try {
          if (user.token) {
            const payload = JSON.parse(
              Buffer.from(user.token.split('.')[1], 'base64').toString()
            );
            token.tokenExpires = payload.exp * 1000;
          }
        } catch (e) {
          // Fallback: 24 hours from now if decoding fails
          token.tokenExpires = Date.now() + 24 * 60 * 60 * 1000;
        }
      }

      // Handle Google Sign In
      if (account && account.provider === 'google') {
        try {
          const { cookies } = await import('next/headers');
          const cookieStore = await cookies();
          const referralCode = cookieStore.get('referral_code')?.value;

          const res = await api.post('/auth/google', {
            idToken: account.id_token,
            referralCode,
          });
          if (!res.data?.success || !res.data?.token) {
            throw new Error('Backend Google sign-in exchange failed');
          }
          if (res.data && res.data.success) {
            const backendUser = res.data.data;
            const backendToken = res.data.token;

            token.id = backendUser._id;
            token.username = backendUser.username;
            token.name = backendUser.firstName || backendUser.username;
            token.role = backendUser.role;
            token.accessToken = backendToken;
            token.avatar = backendUser.avatar;

            token.subscription = backendUser.subscription;
            token.referralStats = backendUser.referralStats;

            // Update expiration for Google login too
            const payload = JSON.parse(
              Buffer.from(backendToken.split('.')[1], 'base64').toString()
            );
            token.tokenExpires = payload.exp * 1000;
          }
        } catch (error) {
          // H8: do not leave a half-authenticated session (Google identity
          // without backend id/role/token). Clear the identity and flag the
          // error; GlobalProvider signs the user out to the login page with
          // a visible message.
          token.id = '';
          token.username = '';
          token.role = '';
          token.accessToken = '';
          token.subscription = undefined;
          token.referralStats = undefined;
          token.error = 'GoogleAuthFailed';
          return token;
        }
      }

      // IMPORTANT: Check if token is expired
      if (token.tokenExpires && Date.now() > (token.tokenExpires as number)) {
        return { ...token, error: 'TokenExpired' };
      }

      return token;
    },
    /**
     * Session Callback
     *
     * Called whenever a session is checked.
     * We populate the session object with data from the token to make it available in the client.
     */
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id;
        session.user.username = token.username;
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.role = token.role;
        session.user.accessToken = token.accessToken;
        session.user.avatar = token.avatar;

        session.user.subscription = token.subscription;

        session.user.referralStats = token.referralStats;

        session.error = token.error;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
  },
  debug: process.env.NODE_ENV === 'development',
  secret: process.env.NEXTAUTH_SECRET,
};
