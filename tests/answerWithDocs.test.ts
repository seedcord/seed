import { NEXT_GUIDE } from '@seedcord/brand';
import { expect } from 'vitest';

import { SectionPickId } from '#components/SectionPicker';

import { askGuide, CONFIRM_SECTION, COOLDOWN_SECTION, guideHit } from './support/services';
import { test } from './support/test';

test("sends the section that you pick to the message's author", async ({ guild }) => {
    askGuide.mockResolvedValue({ hits: [guideHit(COOLDOWN_SECTION), guideHit(CONFIRM_SECTION)] });
    const alice = guild.member('alice');
    const bob = guild.member('bob');
    const question = 'how do I ask before a ban';
    const message = await bob.send(`${alice.mention} ${question}`);

    const picker = await alice.contextMenu('Answer with docs', message);
    expect(askGuide).toHaveBeenCalledWith(question);
    expect(picker.ephemeral).toBe(true);

    await alice.select(picker, SectionPickId, [CONFIRM_SECTION.page]);
    expect(guild.general.messages.at(-1)?.text).toBe(`${bob.mention} ${NEXT_GUIDE.at(CONFIRM_SECTION.path)}`);
});

test('reads a question that Discord sent as an attachment', async ({ guild }) => {
    askGuide.mockResolvedValue({ hits: [guideHit(COOLDOWN_SECTION)] });
    const question = 'how do I slow people down';
    const pasted = new File([question], 'message.txt', { type: 'text/plain' });
    const message = await guild.member('bob').send('', { files: [pasted] });

    await guild.member('alice').contextMenu('Answer with docs', message);

    expect(askGuide).toHaveBeenCalledWith(question);
});

test('says so when nothing in the guide matches', async ({ guild }) => {
    askGuide.mockResolvedValue({ hits: [] });
    const message = await guild.member('bob').send('what is for dinner');

    const reply = await guild.member('alice').contextMenu('Answer with docs', message);

    expect(reply.text).toContain('Nothing in the guide matches that message.');
});
