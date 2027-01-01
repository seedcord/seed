import { env } from 'cloudflare:workers';

import { D1Driver, Seedcord } from '@seedcord/http';
import { Converters, Envapter } from 'envapt';

import { BOT_COLOR } from './lib/colors';
import { OWNER_ID } from './lib/commandScope';
import { Github } from './plugins/Github';
import { Pages } from './plugins/Pages';
import { rolesWith } from './plugins/Roles';
import { Search } from './plugins/Search';
import { Versions } from './plugins/Versions';

const bot = new Seedcord({
    kv: new D1Driver(env.DB),
    // seedcord dev uses the tunnel's address when this is unset
    ...(!Envapter.isDevelopment && { server: { url: `https://${env.BOT_HOST}` } }),
    bot: {
        interactions: {
            path: './handlers'
        },
        commands: {
            path: './commands',
            guilds: Envapter.getAs('TESTING_GUILD_IDS', Converters.array(), [])
        }
    },
    subscribers: {
        path: './subscribers'
    },
    botColor: BOT_COLOR,
    ownerIds: [OWNER_ID],
    notifications: {
        developerUsername: 'materwelonDhruv'
    }
})
    .attach('search', Search)
    .attach('versions', Versions)
    .attach('pages', Pages)
    .attach('github', Github);

// to prevent type cycle
export default bot.attach('roles', rolesWith(bot));
