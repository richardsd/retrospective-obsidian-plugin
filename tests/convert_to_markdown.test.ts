import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'fs';
import * as path from 'path';
import os from 'os';

// tests/convert_to_markdown.test.ts

describe('convert_to_markdown.py', () => {
  it('generates a markdown file from json input', () => {
    const tempDir = mkdtempSync(path.join(os.tmpdir(), 'markdown-test-'));
    const inputFile = path.join(tempDir, 'input.json');
    const outputDir = path.join(tempDir, 'out');

    const sampleData = [
      {
        date: '2024-01-01',
        sections: [
          { title: 'Test', content: 'Testing content' },
        ],
      },
    ];

    writeFileSync(inputFile, JSON.stringify(sampleData, null, 2));

    const scriptPath = path.resolve(__dirname, '../scripts/convert_to_markdown.py');

    execFileSync('python3', [scriptPath, inputFile, outputDir]);

    const expectedFile = path.join(outputDir, '2024-01-01.md');
    expect(existsSync(expectedFile)).toBe(true);
    const content = readFileSync(expectedFile, 'utf-8');
    expect(content.trim()).toBe('# 2024-01-01\n\n## Test\nTesting content');
  });
});
