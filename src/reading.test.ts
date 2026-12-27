import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import reading from './reading.json';
import related from './related.json';

describe('verified bibliography and exhibit wiring', () => {
  it('pins the independently verified DOI order and the seven reference records', () => {
    expect(reading).toHaveLength(7);
    expect(reading.filter(record => record.doi !== null).map(record => record.doi)).toEqual([
      '10.26421/qic15.5-6-6',
      '10.1103/PhysRevApplied.20.064040',
      '10.1038/ncomms1631',
      '10.1117/12.664114',
    ]);
    for (const record of reading) {
      expect(record.label.length).toBeGreaterThan(0);
      expect(record.citation.length).toBeGreaterThan(0);
      expect(record.note.length).toBeGreaterThan(0);
    }
  });
  it('links each source to real exhibits and keeps reading outside the experiment', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const targets = new Set(['panel-photon','panel-experiment','panel-evidence','panel-reconcile','panel-key','panel-message','challenge']);
    for (const record of reading) for (const id of record.supportedExhibits) {
      expect(targets.has(id)).toBe(true);
      expect(html).toContain('id="' + id + '"');
    }
    expect(html.indexOf('</main>')).toBeLessThan(html.indexOf('id="further-reading"'));
    expect(html.indexOf('id="further-reading"')).toBeLessThan(html.indexOf('class="related-demos"'));
    expect(related.map(item => item.id)).toEqual(['bb84','e91','quantum-entropy','key-lifecycle']);
  });
});
