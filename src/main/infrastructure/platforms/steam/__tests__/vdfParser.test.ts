import { describe, expect, it } from 'vitest';
import { parseVdf } from '@main/infrastructure/platforms/steam/vdfParser';

describe('parseVdf', () => {
  it('parses nested VDF objects, escaped quotes, and comments', () => {
    const sample = `
      // Steam library folders
      "libraryfolders"
      {
        "0"
        {
          "path"    "C:\\\\Program Files (x86)\\\\Steam"
          "label"   "Main \\"SSD\\""
        }
      }
    `;

    const parsed = parseVdf(sample);
    const libraries = parsed['libraryfolders'] as Record<string, Record<string, string>>;
    expect(libraries['0']['path']).toBe('C:\\Program Files (x86)\\Steam');
    expect(libraries['0']['label']).toBe('Main "SSD"');
  });

  it('throws on malformed VDF with unbalanced braces', () => {
    expect(() => parseVdf('"AppState" { "appid" "620"')).toThrow(/closing brace/i);
    expect(() => parseVdf('"AppState" { "appid" "unterminated')).toThrow(/Unterminated/i);
  });
});
