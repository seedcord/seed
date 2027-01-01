import { expect } from 'vitest';

import { test } from './support/test';

test('posts a clickable mention for everyone and pings the person you pick', async ({ guild }) => {
    const alice = guild.member('alice');
    const bob = guild.member('bob');

    const reply = await alice.slash('command', { name: 'emojis/delete/app', ping: bob });

    expect(reply.text).toMatch(new RegExp(String.raw`^${bob.mention} </emojis delete app:\d+>$`));
    expect(reply.ephemeral).toBe(false);
});

test('suggests the commands that match what you typed', async ({ guild }) => {
    const choices = await guild.member('alice').autocomplete('command', 'name', 'search g');

    expect(choices).toEqual([{ name: '/search guide - Ask the guide a question', value: 'search/guide' }]);
});

test("says so when the command isn't one of the bot's", async ({ guild }) => {
    const reply = await guild.member('alice').slash('command', { name: 'ban' });

    expect(reply.text).toContain("`ban` isn't one of my commands");
});
