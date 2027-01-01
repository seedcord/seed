import { beforeEach, expect } from 'vitest';

import { answer } from './support/services';
import { test } from './support/test';

const PUBLISHED: Record<string, { latest: string; next: string }> = {
    seedcord: { latest: '1.0.0', next: '1.1.0-next.2' },
    '@seedcord/http': { latest: '1.0.0', next: '1.0.0-rc.1' }
};

let requests = 0;

beforeEach(() => {
    requests = 0;
    answer('https://npm.antfu.dev/', () => {
        requests++;
        return Response.json(
            Object.entries(PUBLISHED).flatMap(([name, tags]) =>
                Object.entries(tags).map(([specifier, version]) => ({
                    name,
                    specifier,
                    version,
                    publishedAt: '2026-12-31T01:53:35.691Z'
                }))
            )
        );
    });
});

test('shows the latest versions and switches to the next ones', async ({ guild }) => {
    const alice = guild.member('alice');
    const links = (): unknown[] => card.components.flatMap(({ label, url }) => (url ? [{ label, url }] : []));

    const card = await alice.slash('versions');
    expect(links()).toContainEqual({ label: '1.0.0', url: 'https://npmx.dev/package/seedcord/v/1.0.0' });

    await alice.click(card, 'Show next versions');
    expect(links()).toContainEqual({ label: '1.1.0-n.2', url: 'https://npmx.dev/package/seedcord/v/1.1.0-next.2' });
    // its next tag is older than latest
    expect(links()).toContainEqual({ label: 'no next', url: 'https://npmx.dev/package/@seedcord/http' });
});

test('switches groups without asking npm again until five minutes pass', async ({ guild, discord }) => {
    const alice = guild.member('alice');
    const card = await alice.slash('versions');

    await alice.click(card, 'Plugins');
    expect(card.text).toContain('linked-roles');
    expect(requests).toBe(1);

    await discord.advance('5m');
    await alice.click(card, 'Tools');
    expect(card.text).toContain('eslint-config');
    expect(requests).toBe(2);
});
