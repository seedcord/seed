import { env } from 'cloudflare:workers';

import { ConnectionService } from 'discord-api-types/v10';
import { beforeEach, describe, expect } from 'vitest';

import { RolesRefreshId } from '#components/RolesCard';

import { answer } from './support/services';
import { test } from './support/test';

import type { TestDiscord, TestGuild, TestMember } from '@seedcord/testing';

const OCTOCAT = { type: ConnectionService.GitHub, id: '1', name: 'Octocat', verified: true };

const github = { member: false, mergedPrs: 0 };

beforeEach(() => {
    Object.assign(github, { member: false, mergedPrs: 0 });
    answer(
        `https://api.github.com/orgs/seedcord/public_members/${OCTOCAT.name}`,
        () => new Response(null, { status: github.member ? 204 : 404 })
    );
    answer('https://api.github.com/search/issues', () => Response.json({ total_count: github.mergedPrs }));
});

async function connect(
    server: TestGuild,
    discord: TestDiscord,
    accounts = [OCTOCAT]
): Promise<{ alice: TestMember; page: Response }> {
    discord.route('GET', '/users/@me/connections', () => Response.json(accounts));
    const alice = server.member('alice');
    return { alice, page: await alice.visit('/linked-roles/verify') };
}

async function sendMergedPr(sender: TestMember, secret: string): Promise<Response> {
    const body = JSON.stringify({
        action: 'closed',
        repository: { full_name: 'seedcord/seedcord' },
        pull_request: { merged: true, user: { login: OCTOCAT.name.toLowerCase() } }
    });
    const encoder = new TextEncoder();
    const algorithm = { name: 'HMAC', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), algorithm, false, ['sign']);
    const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(body))).toHex();

    return await sender.visit('/github', {
        method: 'POST',
        body,
        headers: { 'x-github-event': 'pull_request', 'x-hub-signature-256': `sha256=${signature}` }
    });
}

describe('connecting', () => {
    test('shows which roles you can claim', async ({ seedcordServer, discord }) => {
        github.member = true;

        const { page } = await connect(seedcordServer, discord);
        const text = await page.text();

        expect(page.status).toBe(200);
        expect(text).toContain('Connected');
        expect(text).toContain('You don&#x27;t have a merged PR in the seedcord monorepo yet.');
        expect(text).not.toContain('Not showing as member.');
    });

    test('asks for a GitHub account first', async ({ seedcordServer, discord }) => {
        const { page } = await connect(seedcordServer, discord, []);

        expect(await page.text()).toContain('Link GitHub first');
    });
});

describe('Refresh', () => {
    test('picks up a PR that got merged after you connected', async ({ seedcordServer, discord }) => {
        const { alice } = await connect(seedcordServer, discord);
        github.mergedPrs = 1;

        const refreshed = await alice.click(await alice.slash('roles'), RolesRefreshId);

        expect(refreshed.text).toMatch(/\*\*member\*\* \(Not showing as member/);
        expect(refreshed.text).toMatch(/\*\*contributor\*\*$/m);
    });

    test("sends you to connect when you haven't yet", async ({ seedcordServer }) => {
        const alice = seedcordServer.member('alice');

        const refused = await alice.click(await alice.slash('roles'), RolesRefreshId);

        expect(refused.text).toContain("You haven't connected yet.");
    });
});

describe('the GitHub webhook', () => {
    test('updates the author of a merged PR', async ({ seedcordServer, discord }) => {
        const saved: unknown[] = [];
        discord.route('PUT', '/users/@me/applications/:id/role-connection', async ({ body, next }) => {
            saved.push(body);
            return await next();
        });
        const { alice } = await connect(seedcordServer, discord);
        github.mergedPrs = 1;

        const response = await sendMergedPr(alice, env.GITHUB_WEBHOOK_SECRET);

        expect(response.status).toBe(204);
        expect(saved).toMatchObject([{ metadata: { merged_prs: '0' } }, { metadata: { merged_prs: '1' } }]);
    });

    test('refuses a request with the wrong signature', async ({ seedcordServer }) => {
        const response = await sendMergedPr(seedcordServer.member('alice'), 'someone-elses-secret');

        expect(response.status).toBe(401);
    });
});
