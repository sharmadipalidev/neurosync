import { processOAuthCallback } from 'corsair/oauth';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { corsair } from '@/server/corsair';
import { auth } from '@/lib/auth';
import { env } from '@/env';
import { createHmac, timingSafeEqual } from 'node:crypto';

const APP_URL = (process.env.APP_URL ?? env.NEXT_PUBLIC_APP_URL).replace(/\/$/, '');
const REDIRECT_URI = `${APP_URL}/api/corsair-callback`;

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    const clearCookie = {
        'Set-Cookie': 'oauth_state=; HttpOnly; Path=/; Max-Age=0',
        'Content-Type': 'text/html',
    };

    if (error) {
        return new NextResponse(
            `<html><body><h2>Authorization failed</h2><p>${escapeHtml(error)}</p><p><a href="/gmail">Back to app</a></p></body></html>`,
            { status: 400, headers: clearCookie },
        );
    }

    if (!code || !state) {
        return new NextResponse('<p>Missing code or state.</p>', {
            status: 400,
            headers: clearCookie,
        });
    }

    const session = await auth.api.getSession({ headers: request.headers });
    const expected = session ? createHmac('sha256', env.BETTER_AUTH_SECRET).update(JSON.stringify([state, session.user.id, session.session.id])).digest() : null;
    const actual = Buffer.from(request.cookies.get('oauth_state')?.value ?? '', 'hex');
    if (!expected || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        return new NextResponse('<p>Invalid state. Possible CSRF attempt.</p>', {
            status: 400,
            headers: clearCookie,
        });
    }

    try {
        await processOAuthCallback(corsair, {
            code,
            state,
            redirectUri: REDIRECT_URI,
        });

        const response = NextResponse.redirect(new URL('/gmail', request.url));
        response.cookies.delete('oauth_state');
        return response;
    } catch (err) {
        console.error("Google integration callback failed");
        const message = "Unable to finish Google authorization. Please try connecting again.";
        const response = new NextResponse(
            `<html><body><h2>OAuth error</h2><p>${escapeHtml(message)}</p><p><a href="/gmail">Back to app</a></p></body></html>`,
            { status: 500, headers: { 'Content-Type': 'text/html' } },
        );
        response.cookies.delete('oauth_state');
        return response;
    }
}
