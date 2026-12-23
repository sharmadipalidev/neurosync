import { generateOAuthUrl } from 'corsair/oauth';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { corsair, prepareGoogleConnection } from '@/server/corsair';
import { env } from '@/env';
import { createHmac } from 'node:crypto';
import { auth } from "@/lib/auth";

const APP_URL = (process.env.APP_URL ?? env.NEXT_PUBLIC_APP_URL).replace(/\/$/, '');
const REDIRECT_URI = `${APP_URL}/api/corsair-callback`;

export async function GET(request: NextRequest) {
    try {
        const session = await auth.api.getSession({ headers: request.headers });
        const userId = session?.user?.id;
        const userEmail = session?.user?.email;
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const plugin = new URL(request.url).searchParams.get('plugin');
        if (plugin !== 'gmail' && plugin !== 'googlecalendar') {
            return NextResponse.json({ error: 'Invalid plugin' }, { status: 400 });
        }

        await prepareGoogleConnection(userId);

        const { url, state } = await generateOAuthUrl(corsair, plugin, {
            tenantId: userId,
            redirectUri: REDIRECT_URI,
        });

        const oauthUrl = new URL(url);
        if (userEmail) {
            oauthUrl.searchParams.set('login_hint', userEmail);
        }

        oauthUrl.searchParams.set('prompt', 'select_account consent');
        const signature = createHmac('sha256', env.BETTER_AUTH_SECRET).update(JSON.stringify([state, userId, session.session.id])).digest('hex');
        const response = NextResponse.redirect(oauthUrl.toString());
        response.cookies.set('oauth_state', signature, {
            path: '/',
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 10,
        });
        return response;
    } catch (e: any) {
        console.error("Google connection initialization failed");
        return NextResponse.json({ error: 'Internal Server Error', message: 'Unable to connect account' }, { status: 500 });
    }
}
