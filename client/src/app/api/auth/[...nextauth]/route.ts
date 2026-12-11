import { authOptions } from '@/lib/auth';
import NextAuth from 'next-auth';

const handler = NextAuth(authOptions);

console.log('NextAuth route handler initialization');

export const dynamic = 'force-dynamic';
export { handler as GET, handler as POST };
