#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const schemaUrl = new URL('../schemas/handoff-receipt.schema.json', import.meta.url);

function parseScalar(source, lineNumber) {
  const value = source.trim();

  if (value === 'null' || value === '~') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) return Number(value);
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`Invalid double-quoted value on frontmatter line ${lineNumber}`);
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  if (value === '[]' || value === '{}') return JSON.parse(value);
  if (value === '') throw new Error(`Missing value on frontmatter line ${lineNumber}`);
  return value;
}

function parseFrontmatterYaml(source) {
  const lines = source.replaceAll('\t', '  ').split(/\r?\n/);

  const indentation = (line) => line.match(/^ */)[0].length;
  const isIgnored = (line) => line.trim() === '' || line.trimStart().startsWith('#');

  function nextContent(index) {
    while (index < lines.length && isIgnored(lines[index])) index += 1;
    return index;
  }

  function parseBlockScalar(index, parentIndent) {
    const collected = [];
    let contentIndent = null;

    while (index < lines.length) {
      const line = lines[index];
      if (line.trim() !== '' && indentation(line) <= parentIndent) break;
      if (line.trim() !== '' && contentIndent === null) contentIndent = indentation(line);
      if (line.trim() === '') {
        collected.push('');
      } else {
        collected.push(line.slice(contentIndent));
      }
      index += 1;
    }

    return { value: `${collected.join('\n').replace(/\n+$/, '')}\n`, next: index };
  }

  function splitProperty(text, lineNumber) {
    const match = text.match(/^([A-Za-z][A-Za-z0-9_-]*):(?:\s*(.*))?$/);
    if (!match) throw new Error(`Expected key: value on frontmatter line ${lineNumber}`);
    return { key: match[1], rest: match[2] ?? '' };
  }

  function parseNode(start, expectedIndent) {
    let index = nextContent(start);
    if (index >= lines.length) throw new Error('Unexpected end of frontmatter');
    if (indentation(lines[index]) !== expectedIndent) {
      throw new Error(`Unexpected indentation on frontmatter line ${index + 1}`);
    }

    return lines[index].trimStart().startsWith('- ')
      ? parseArray(index, expectedIndent)
      : parseObject(index, expectedIndent);
  }

  function parsePropertyValue(rest, index, parentIndent) {
    if (rest === '|') return parseBlockScalar(index + 1, parentIndent);
    if (rest !== '') return { value: parseScalar(rest, index + 1), next: index + 1 };

    const childIndex = nextContent(index + 1);
    if (childIndex >= lines.length || indentation(lines[childIndex]) <= parentIndent) {
      throw new Error(`Missing nested value on frontmatter line ${index + 1}`);
    }
    return parseNode(childIndex, indentation(lines[childIndex]));
  }

  function parseObject(start, expectedIndent) {
    const object = {};
    let index = start;

    while (index < lines.length) {
      index = nextContent(index);
      if (index >= lines.length || indentation(lines[index]) < expectedIndent) break;
      if (indentation(lines[index]) > expectedIndent) {
        throw new Error(`Unexpected indentation on frontmatter line ${index + 1}`);
      }
      if (lines[index].trimStart().startsWith('- ')) break;

      const { key, rest } = splitProperty(lines[index].trim(), index + 1);
      if (Object.hasOwn(object, key)) throw new Error(`Duplicate key "${key}" on frontmatter line ${index + 1}`);
      const parsed = parsePropertyValue(rest, index, expectedIndent);
      object[key] = parsed.value;
      index = parsed.next;
    }

    return { value: object, next: index };
  }

  function parseArray(start, expectedIndent) {
    const array = [];
    let index = start;

    while (index < lines.length) {
      index = nextContent(index);
      if (index >= lines.length || indentation(lines[index]) < expectedIndent) break;
      if (indentation(lines[index]) !== expectedIndent || !lines[index].trimStart().startsWith('- ')) break;

      const content = lines[index].trimStart().slice(2).trim();
      if (content === '') {
        const childIndex = nextContent(index + 1);
        if (childIndex >= lines.length || indentation(lines[childIndex]) <= expectedIndent) {
          throw new Error(`Missing list item on frontmatter line ${index + 1}`);
        }
        const parsed = parseNode(childIndex, indentation(lines[childIndex]));
        array.push(parsed.value);
        index = parsed.next;
        continue;
      }

      if (/^[A-Za-z][A-Za-z0-9_-]*:/.test(content)) {
        const object = {};
        const { key, rest } = splitProperty(content, index + 1);
        const first = parsePropertyValue(rest, index, expectedIndent);
        object[key] = first.value;
        index = first.next;

        const siblingIndex = nextContent(index);
        if (siblingIndex < lines.length && indentation(lines[siblingIndex]) > expectedIndent) {
          const siblings = parseObject(siblingIndex, indentation(lines[siblingIndex]));
          for (const [siblingKey, siblingValue] of Object.entries(siblings.value)) {
            if (Object.hasOwn(object, siblingKey)) {
              throw new Error(`Duplicate key "${siblingKey}" on frontmatter line ${siblingIndex + 1}`);
            }
            object[siblingKey] = siblingValue;
          }
          index = siblings.next;
        }
        array.push(object);
        continue;
      }

      array.push(parseScalar(content, index + 1));
      index += 1;
    }

    return { value: array, next: index };
  }

  const first = nextContent(0);
  if (first >= lines.length) throw new Error('Frontmatter is empty');
  const parsed = parseNode(first, indentation(lines[first]));
  const trailing = nextContent(parsed.next);
  if (trailing < lines.length) throw new Error(`Could not parse frontmatter line ${trailing + 1}`);
  return parsed.value;
}

export function parseReceiptText(source) {
  const text = source.replace(/^\uFEFF/, '');
  const trimmed = text.trimStart();

  if (trimmed.startsWith('{')) {
    try {
      return JSON.parse(trimmed);
    } catch (error) {
      throw new Error(`Invalid JSON: ${error.message}`);
    }
  }

  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) throw new Error('Expected a JSON object or Markdown with YAML frontmatter delimited by ---');
  return parseFrontmatterYaml(match[1]);
}

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (Number.isInteger(value)) return 'integer';
  return typeof value;
}

function isRfc3339DateTime(value) {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))$/
  );
  if (!match) return false;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  return month >= 1
    && month <= 12
    && day >= 1
    && day <= daysInMonth[month - 1]
    && Number(hourText) <= 23
    && Number(minuteText) <= 59
    && Number(secondText) <= 60
    && (offsetHourText === undefined || Number(offsetHourText) <= 23)
    && (offsetMinuteText === undefined || Number(offsetMinuteText) <= 59);
}

function resolveRef(rootSchema, reference) {
  if (!reference.startsWith('#/')) throw new Error(`Unsupported schema reference: ${reference}`);
  return reference.slice(2).split('/').reduce((value, segment) => {
    const key = segment.replaceAll('~1', '/').replaceAll('~0', '~');
    return value?.[key];
  }, rootSchema);
}

export function validateAgainstSchema(value, schema, rootSchema = schema, path = '') {
  if (schema.$ref) return validateAgainstSchema(value, resolveRef(rootSchema, schema.$ref), rootSchema, path);

  const errors = [];
  const location = path || '/';
  const expectedTypes = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
  const actualType = typeOf(value);

  if (expectedTypes.length > 0 && !expectedTypes.includes(actualType)) {
    return [`${location} must be ${expectedTypes.join(' or ')}; received ${actualType}`];
  }
  if (Object.hasOwn(schema, 'const') && value !== schema.const) {
    errors.push(`${location} must equal ${JSON.stringify(schema.const)}`);
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${location} must be one of ${schema.enum.map((item) => JSON.stringify(item)).join(', ')}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${location} must contain at least ${schema.minLength} character(s)`);
    }
    if (schema.format === 'date-time') {
      if (!isRfc3339DateTime(value)) {
        errors.push(`${location} must be an RFC 3339 date-time`);
      }
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${location} must contain at least ${schema.minItems} item(s)`);
    }
    if (schema.items) {
      value.forEach((item, index) => {
        errors.push(...validateAgainstSchema(item, schema.items, rootSchema, `${path}/${index}`));
      });
    }
  }
  if (actualType === 'object') {
    for (const required of schema.required ?? []) {
      if (!Object.hasOwn(value, required)) errors.push(`${location} is missing required property "${required}"`);
    }
    for (const [key, child] of Object.entries(value)) {
      if (schema.properties?.[key]) {
        errors.push(...validateAgainstSchema(child, schema.properties[key], rootSchema, `${path}/${key}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}/${key} is not allowed`);
      }
    }
  }

  return errors;
}

export async function validateReceiptFile(receiptPath) {
  const [source, schemaSource] = await Promise.all([
    readFile(receiptPath, 'utf8'),
    readFile(schemaUrl, 'utf8')
  ]);
  const receipt = parseReceiptText(source);
  const schema = JSON.parse(schemaSource);
  return validateAgainstSchema(receipt, schema);
}

async function main(paths) {
  if (paths.length === 0) {
    console.error('Usage: node scripts/validate-receipt.mjs <receipt.json|receipt.md> [...]');
    process.exitCode = 2;
    return;
  }

  let invalid = false;
  for (const receiptPath of paths) {
    try {
      const errors = await validateReceiptFile(receiptPath);
      if (errors.length === 0) {
        console.log(`✓ ${receiptPath} is a valid handoff receipt`);
      } else {
        invalid = true;
        console.error(`✗ ${receiptPath} is not a valid handoff receipt`);
        errors.forEach((error) => console.error(`  - ${error}`));
      }
    } catch (error) {
      invalid = true;
      console.error(`✗ ${receiptPath}: ${error.message}`);
    }
  }
  if (invalid) process.exitCode = 1;
}

const isCli = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isCli) await main(process.argv.slice(2));
