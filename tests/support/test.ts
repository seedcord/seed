import { test as botTest } from '@seedcord/testing';

import { SEEDCORD_GUILD_ID } from '#lib/commandScope';

// discord refuses to deploy /roles if the bot isn't in this server
export const test = botTest.extend('seedcordServer', { auto: true }, ({ discord }) =>
    discord.guild('seedcord', { id: SEEDCORD_GUILD_ID })
);
