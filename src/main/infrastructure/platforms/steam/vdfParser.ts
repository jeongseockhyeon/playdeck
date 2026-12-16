export interface VdfObject {
  [key: string]: string | VdfObject;
}

type VdfToken = { type: 'string'; value: string } | { type: 'brace'; value: '{' | '}' };

function tokenizeVdf(input: string): VdfToken[] {
  const tokens: VdfToken[] = [];
  let index = 0;

  while (index < input.length) {
    const char = input[index];

    if (char === ' ' || char === '\t' || char === '\r' || char === '\n') {
      index += 1;
      continue;
    }

    if (char === '/' && input[index + 1] === '/') {
      while (index < input.length && input[index] !== '\n') {
        index += 1;
      }
      continue;
    }

    if (char === '{' || char === '}') {
      tokens.push({ type: 'brace', value: char });
      index += 1;
      continue;
    }

    if (char === '"') {
      index += 1;
      let value = '';
      let closed = false;

      while (index < input.length) {
        const current = input[index];
        if (current === '\\' && index + 1 < input.length) {
          const next = input[index + 1];
          if (next === '"' || next === '\\') {
            value += next;
            index += 2;
            continue;
          }
          if (next === 'n') {
            value += '\n';
            index += 2;
            continue;
          }
          if (next === 't') {
            value += '\t';
            index += 2;
            continue;
          }
        }

        if (current === '"') {
          index += 1;
          closed = true;
          break;
        }

        value += current;
        index += 1;
      }

      if (!closed) {
        throw new Error('Unterminated quoted string in VDF content.');
      }

      tokens.push({ type: 'string', value });
      continue;
    }

    let bare = '';
    while (index < input.length) {
      const current = input[index];
      if (
        current === ' ' ||
        current === '\t' ||
        current === '\r' ||
        current === '\n' ||
        current === '{' ||
        current === '}' ||
        current === '"'
      ) {
        break;
      }
      bare += current;
      index += 1;
    }

    tokens.push({ type: 'string', value: bare });
  }

  return tokens;
}

function parseObject(
  tokens: VdfToken[],
  cursor: { pos: number },
  expectClosingBrace: boolean
): VdfObject {
  const result: VdfObject = {};

  while (cursor.pos < tokens.length) {
    const token = tokens[cursor.pos];

    if (token.type === 'brace' && token.value === '}') {
      if (!expectClosingBrace) {
        throw new Error('Unexpected closing brace "}" in VDF content.');
      }
      cursor.pos += 1;
      return result;
    }

    if (token.type !== 'string') {
      throw new Error(`Expected key string in VDF content, got "${token.value}".`);
    }

    const key = token.value;
    cursor.pos += 1;

    const next = tokens[cursor.pos];
    if (!next) {
      throw new Error(`Unexpected end of VDF content after key "${key}".`);
    }

    if (next.type === 'brace' && next.value === '{') {
      cursor.pos += 1;
      result[key] = parseObject(tokens, cursor, true);
    } else if (next.type === 'string') {
      cursor.pos += 1;
      result[key] = next.value;
    } else {
      throw new Error(`Expected value or "{" after key "${key}" in VDF content.`);
    }
  }

  if (expectClosingBrace) {
    throw new Error('Unexpected end of VDF content before closing brace "}".');
  }

  return result;
}

/**
 * Parses Valve KeyValues (VDF / ACF) text into nested string-indexed objects.
 */
export function parseVdf(content: string): VdfObject {
  const tokens = tokenizeVdf(content);
  return parseObject(tokens, { pos: 0 }, false);
}
