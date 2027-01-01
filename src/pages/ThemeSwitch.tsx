import { Button, cn, Icon } from '@seedcord/ui';
import { MoonStar, Sun } from 'lucide-react';

import type { ReactNode } from 'react';

// ThemeProvider's script reads 'theme' from localStorage on load, so keep the key the same
const SWITCH_ON_CLICK = `
document.currentScript.previousElementSibling.onclick = () => {
    const root = document.documentElement;
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    localStorage.setItem('theme', theme);
};`;

// the ui package's ThemeToggle doesn't work here because it needs react in the browser
export function ThemeSwitch(): ReactNode {
    return (
        <>
            <Button
                variant="ghost"
                size="icon"
                aria-label="Toggle theme"
                title="Toggle theme"
                className={cn('size-8 rounded-sm hover:bg-(--poster-chip) hover:text-(--pith) max-sm:-mx-1')}
            >
                <Icon icon={MoonStar} className={cn('in-data-[theme=dark]:hidden')} />
                <Icon icon={Sun} className={cn('not-in-data-[theme=dark]:hidden')} />
            </Button>
            <script dangerouslySetInnerHTML={{ __html: SWITCH_ON_CLICK }} />
        </>
    );
}
