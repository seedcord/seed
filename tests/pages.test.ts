import { expect } from 'vitest';

import { test } from './support/test';

test("serves the landing page with the visitor's color scheme", async ({ guild }) => {
    const page = await guild.member('alice').visit('/');
    const text = await page.text();

    expect(page.status).toBe(200);
    expect(text).toContain('Add seed');
    // this script sets the data-theme that tokens.css needs for its dark colors
    expect(text).toMatch(/<script>.*prefers-color-scheme: dark.*"data-theme".*<\/script>/);
    expect(text).toContain('aria-label="Toggle theme"');
});
