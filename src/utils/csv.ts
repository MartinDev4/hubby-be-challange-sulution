import csv from 'csv-parser';

type CsvRow = Record<string, string>;

const BOM = /^\uFEFF/;
const CR = /\r/g;

const normalizeHeader = (h: string) =>
  h.replace(BOM, '').replace(CR, '').trim();

const normalizeValue = (v: unknown) =>
  typeof v === 'string' ? v.trim() : '';

export const parseCsvStream = (
  stream: NodeJS.ReadableStream
): Promise<CsvRow[]> => {
  return new Promise((resolve, reject) => {
    const results: CsvRow[] = [];

    stream
      .pipe(
        csv({
          mapHeaders: ({ header }) =>
            header ? normalizeHeader(header) : header,
          mapValues: ({ value }) =>
            normalizeValue(value),
        })
      )
      .on('data', (row: CsvRow) => {
        const normalized: CsvRow = {};

        for (const key in row) {
          normalized[normalizeHeader(key)] = row[key];
        }

        results.push(normalized);
      })
      .on('end', () => {
        if (!results.length) {
          const err = new Error('CSV is empty');
          console.warn('parseCsvStream: empty CSV');
          return reject(err);
        }
        resolve(results);
      })
      .on('error', (err) => {
        console.error('parseCsvStream: stream error', err);
        reject(err);
      });
  });
}
