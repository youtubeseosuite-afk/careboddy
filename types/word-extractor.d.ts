// Fil: types/word-extractor.d.ts
// Status: NY
// Typer til pakken word-extractor, som ikke selv har nogen.

declare module "word-extractor" {
  export default class WordExtractor {
    extract(source: Buffer | string): Promise<{ getBody(): string }>;
  }
}
