import { ButtonBuilder } from '@discordjs/builders';
import { Emojis, RowComponent } from '@seedcord/http';
import { ButtonStyle } from 'discord-api-types/v10';

import { VersionsNavId } from '#components/versions/view';

import type { VersionsView } from '#components/versions/view';

export class ChannelToggle extends RowComponent<'actions'> {
    constructor(view: VersionsView) {
        super('actions');

        const channel = view.channel === 'latest' ? 'next' : 'latest';

        this.instance.addComponents(
            new ButtonBuilder()
                .setCustomId(VersionsNavId.encode({ ...view, channel }))
                .setLabel(`Show ${channel} versions`)
                .setEmoji(channel === 'latest' ? Emojis.Latest : Emojis.Next)
                .setStyle(ButtonStyle.Secondary)
        );
    }
}
