import { NEXT_GUIDE, PRODUCTION_SITES } from '@seedcord/brand';
import { describe, expect } from 'vitest';

import { GuideMissId } from '#components/GuideMissButton';
import { LOOKING_FOR_INPUT } from '#components/GuideMissModal';

import { askGuide, CONFIRM_SECTION, COOLDOWN_SECTION, guideHit } from './support/services';
import { test } from './support/test';

const COOLDOWN_URL = NEXT_GUIDE.at(COOLDOWN_SECTION.path);
const QUESTION = 'how do I slow people down';

describe('/search docs', () => {
    const HTTP_HANDLER_URL = PRODUCTION_SITES.docs.at('/packages/http/latest/classes/slashhandler');

    test('links the symbol that you picked from the suggestions', async ({ guild }) => {
        const alice = guild.member('alice');
        const [choice] = await alice.autocomplete('search/docs', 'query', 'SlashHandler', { transport: 'http' });
        expect(choice?.name).toBe('SlashHandler · http - SlashHandler on http');

        const reply = await alice.slash('search/docs', { query: String(choice?.value) });

        expect(reply.text).toBe(HTTP_HANDLER_URL);
        expect(reply.ephemeral).toBe(true);
    });

    test("hides the transport that you don't use", async ({ guild }) => {
        const alice = guild.member('alice');
        const values = async (transport: 'http' | 'gateway'): Promise<unknown[]> => {
            const choices = await alice.autocomplete('search/docs', 'query', 'SlashHandler', { transport });
            return choices.map(({ value }) => value);
        };

        expect(await values('http')).toEqual(['http/classes/slashhandler']);
        expect(await values('gateway')).toEqual(['gateway/classes/slashhandler']);
    });

    test('posts a public link without a preview and pings someone', async ({ guild }) => {
        const bob = guild.member('bob');

        const reply = await guild.member('alice').slash('search/docs', {
            query: 'http/classes/slashhandler',
            public: true,
            ping: bob,
            'suppress-embed': true
        });

        expect(reply.text).toBe(`${bob.mention} <${HTTP_HANDLER_URL}>`);
        expect(reply.ephemeral).toBe(false);
    });

    test("says so when it can't find the symbol", async ({ guild }) => {
        const reply = await guild.member('alice').slash('search/docs', { query: 'zzzzqqqq' });

        expect(reply.text).toContain('Nothing found.');
    });
});

describe('/search guide', () => {
    test('links the section that you picked without asking the guide worker', async ({ guild }) => {
        const alice = guild.member('alice');
        const choices = await alice.autocomplete('search/guide', 'question', 'cooldown');
        expect(choices).toEqual([
            { name: 'Cooldowns', value: COOLDOWN_SECTION.path },
            { name: 'Ask: cooldown', value: 'cooldown' }
        ]);

        const reply = await alice.slash('search/guide', { question: COOLDOWN_SECTION.path });

        expect(reply.text).toBe(COOLDOWN_URL);
        expect(reply.components).toEqual([]);
        expect(askGuide).not.toHaveBeenCalled();
    });

    test('shows the retry time if the guide worker is over its daily limit', async ({ guild }) => {
        askGuide.mockResolvedValue({ retryAfterSeconds: 60 });

        const reply = await guild.member('alice').slash('search/guide', { question: QUESTION });

        expect(reply.text).toMatch(/Guide search is out for today\. Try again \*\*<t:\d+:R>\*\*/);
    });
});

describe('reporting a bad guide answer', () => {
    test('sends the question, the answer, and the place to the log webhook', async ({ guild, discord }) => {
        askGuide.mockResolvedValue({ hits: [guideHit(COOLDOWN_SECTION), guideHit(CONFIRM_SECTION)] });
        const reports: string[] = [];
        discord.route('POST', '/webhooks/:id/handled', ({ body }) => {
            reports.push(JSON.stringify(body));
            return new Response(null, { status: 204 });
        });
        const alice = guild.member('alice');

        const answer = await alice.slash('search/guide', { question: QUESTION });
        expect(answer.text).toBe(COOLDOWN_URL);
        const form = await alice.click(answer, GuideMissId);
        const thanks = await alice.submit(form, { [LOOKING_FOR_INPUT]: 'rate limits @everyone' });

        expect(thanks.components.map(({ label }) => label)).toEqual(['Thanks! Ask in the support server']);
        expect(reports).toHaveLength(1);
        expect(reports[0]).toContain(QUESTION);
        expect(reports[0]).toContain(COOLDOWN_SECTION.page);
        expect(reports[0]).toContain('rate limits @\u200Beveryone');
        expect(reports[0]).toContain(`**${guild.name}** through the server install`);
    });

    test('refuses a search from more than a day ago', async ({ guild, discord }) => {
        askGuide.mockResolvedValue({ hits: [guideHit(COOLDOWN_SECTION)] });
        const alice = guild.member('alice');
        const answer = await alice.slash('search/guide', { question: QUESTION });

        await discord.advance('25h');
        const refused = await alice.submit(await alice.click(answer, GuideMissId));

        expect(refused.followUps.at(-1)?.text).toContain('This search is too old to report.');
    });

    test('only shows the report button on a private answer', async ({ guild }) => {
        askGuide.mockResolvedValue({ hits: [guideHit(COOLDOWN_SECTION)] });

        const reply = await guild.member('alice').slash('search/guide', { question: QUESTION, public: true });

        expect(reply.components).toEqual([]);
    });
});
