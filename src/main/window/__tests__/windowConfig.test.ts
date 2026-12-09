import { describe, expect, it } from 'vitest';
import { createMainWindowOptions, createMainWindowWebPreferences } from '@main/window/windowConfig';

describe('windowConfig security settings', () => {
  it('enforces contextIsolation, disables nodeIntegration, and enables sandbox', () => {
    const prefs = createMainWindowWebPreferences('/path/to/preload.js');

    expect(prefs.contextIsolation).toBe(true);
    expect(prefs.nodeIntegration).toBe(false);
    expect(prefs.sandbox).toBe(true);
    expect(prefs.preload).toBe('/path/to/preload.js');
  });

  it('applies secure webPreferences in createMainWindowOptions', () => {
    const options = createMainWindowOptions('/custom/preload.js');

    expect(options.webPreferences?.contextIsolation).toBe(true);
    expect(options.webPreferences?.nodeIntegration).toBe(false);
    expect(options.webPreferences?.sandbox).toBe(true);
    expect(options.webPreferences?.preload).toBe('/custom/preload.js');
  });
});
