import { Routes } from 'discord-api-types/v10';
import { describe, expect } from 'vitest';

import { EmojiDeleteId, EmojiPickId } from '#components/emojis/view';
import { OWNER_ID } from '#lib/commandScope';

import { test } from './support/test';

import type { TestGuild, TestMember } from '@seedcord/testing';
import type { APIEmoji } from 'discord-api-types/v10';

const PIXEL = Uint8Array.fromBase64(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
);

const image = (name: string, padding = 0): File =>
    new File([PIXEL, new Uint8Array(padding)], name, { type: 'image/png' });

async function emojiNames(guild: TestGuild): Promise<APIEmoji['name'][]> {
    const emojis = (await guild.owner.rest.get(Routes.guildEmojis(guild.id))) as APIEmoji[];
    return emojis.map(({ name }) => name);
}

function modWith(guild: TestGuild, permission: 'CreateGuildExpressions' | 'ManageGuildExpressions'): TestMember {
    guild.bot.grant(permission);
    return guild.member('mod', { permissions: [permission] });
}

describe('Add as Server Emoji', () => {
    test('adds each image under its file name and reports the ones that are too big', async ({ guild }) => {
        const mod = modWith(guild, 'CreateGuildExpressions');
        // discord only needs Create. this is here because @seedcord/testing 0.1.0 checks for Manage
        guild.bot.grant('ManageGuildExpressions');
        const files = [image('party time.png'), image('huge.png', 262_144)];

        const reply = await mod.contextMenu('Add as Server Emoji', await mod.send('', { files }));

        expect(reply.text).toMatch(/<:party_time:\d+>/);
        expect(reply.text).toContain('`huge` failed: the image is over 256 KB.');
        expect(await emojiNames(guild)).toEqual(['party_time']);
    });

    test("says so when the message doesn't have an image", async ({ guild }) => {
        const mod = modWith(guild, 'CreateGuildExpressions');

        const reply = await mod.contextMenu('Add as Server Emoji', await mod.send('just text'));

        expect(reply.text).toContain("That message doesn't have any images.");
    });
});

test('only lets the owner add app emojis', async ({ guild }) => {
    const alice = guild.member('alice');
    const owner = guild.member('dhruv', { id: OWNER_ID });
    const message = await alice.send('', { files: [image('party.png')] });

    const refused = await alice.contextMenu('Add as App Emoji', message);
    const added = await owner.contextMenu('Add as App Emoji', message);

    expect(refused.text).not.toContain('party');
    expect(added.text).toMatch(/<:party:\d+>/);
});

describe('/emojis delete guild', () => {
    test('deletes only the emojis that you picked, after you confirm', async ({ guild }) => {
        const mod = modWith(guild, 'ManageGuildExpressions');
        for (const name of ['keep', 'old', 'older']) guild.emoji(name);

        const card = await mod.slash('emojis/delete/guild');
        await mod.select(card, EmojiPickId, ['old', 'older']);
        expect(card.components.map(({ label }) => label)).toContain('Delete 2 emojis');
        expect(await emojiNames(guild)).toHaveLength(3);

        await mod.click(card, EmojiDeleteId);
        expect(await emojiNames(guild)).toEqual(['keep']);
        expect(card.text).toContain('1 emoji');
    });

    test('shows the rest of the emojis on a second page', async ({ guild }) => {
        const mod = modWith(guild, 'ManageGuildExpressions');
        for (let index = 0; index < 26; index++) guild.emoji(`emoji_${index}`);

        const card = await mod.slash('emojis/delete/guild');
        expect(card.text).toContain('page 1 of 2');

        await mod.click(card, 'Older →');
        expect(card.text).toContain('page 2 of 2');
        expect(card.components).toMatchObject([
            { label: 'Pick emojis to delete' },
            { label: '← Newer', disabled: false },
            { label: 'Older →', disabled: true }
        ]);
    });
});
