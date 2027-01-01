import { env } from 'cloudflare:workers';

import { NEXT_GUIDE } from '@seedcord/brand';
import { DocKind, guideResult, REFERENCE_SEARCH_URL } from '@seedcord/docs-search';
import { beforeEach, vi } from 'vitest';

import type { GuideResult, GuideSection, GuideService, SearchIndexEntry } from '@seedcord/docs-search';

type Answer = (request: Request) => Response | Promise<Response>;

const answers = new Map<string, Answer>();

export function answer(urlPrefix: string, reply: Answer): void {
    answers.set(urlPrefix, reply);
}

export const COOLDOWN_SECTION: GuideSection = {
    path: '/checks/cooldown/',
    tab: 'Checks',
    page: 'Cooldowns',
    text: 'Limit how often someone can run a command.'
};

export const CONFIRM_SECTION: GuideSection = {
    path: '/components/confirm/',
    tab: 'Components',
    page: 'Confirm prompts',
    text: 'Ask someone to confirm before you do anything.'
};

export const askGuide = vi.fn<GuideService['ask']>();

export const guideHit = (section: GuideSection): GuideResult => guideResult(section, { by: 'meaning' }, NEXT_GUIDE);

const guideWorker = {
    fetch: () => Promise.resolve(Response.json([COOLDOWN_SECTION, CONFIRM_SECTION])),
    connect: vi.fn<Fetcher['connect']>(),
    ask: askGuide
};

function classEntry(name: string, transport: 'http' | 'gateway'): SearchIndexEntry {
    const slug = `classes/${name.toLowerCase()}`;
    return {
        slug,
        name,
        qualifiedName: name,
        packageName: `@seedcord/${transport}`,
        kind: DocKind.Class,
        tokens: [name.toLowerCase()],
        action: {
            id: `${transport}/${slug}`,
            label: name,
            path: `${transport}/${name}`,
            href: `/packages/${transport}/latest/${slug}`,
            kind: 'class',
            description: `${name} on ${transport}`
        }
    };
}

const DOCS_FILES: Record<string, unknown> = {
    '/packages.json': ['http', 'gateway'].map((id) => ({
        id,
        label: id,
        fullName: `@seedcord/${id}`,
        latest: '1.0.0',
        prerelease: null
    })),
    '/http/1.0.0.json': [classEntry('SlashHandler', 'http')],
    '/gateway/1.0.0.json': [classEntry('SlashHandler', 'gateway')]
};

beforeEach(() => {
    askGuide.mockReset();
    answers.clear();
    answer(REFERENCE_SEARCH_URL, ({ url }) => Response.json(DOCS_FILES[url.slice(REFERENCE_SEARCH_URL.length)]));

    const realFetch = globalThis.fetch;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
        const request = new Request(input, init);
        const reply = [...answers].find(([urlPrefix]) => request.url.startsWith(urlPrefix))?.[1];
        return await (reply ? reply(request) : realFetch(request));
    });
    vi.spyOn(env, 'GUIDE', 'get').mockReturnValue(guideWorker);
});
