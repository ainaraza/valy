import { Pipe, PipeTransform } from '@angular/core';
import { marked } from 'marked';

/**
 * Renders the Markdown of an answer to HTML, turning the `[n]` citations into
 * superscript markers. Bind the result with `[innerHTML]`: Angular sanitizes
 * it, so a script or an event handler in the answer is never executed.
 */
@Pipe({ name: 'markdown' })
export class MarkdownPipe implements PipeTransform {
  transform(value: string): string {
    const html = marked.parse(value, { async: false, gfm: true, breaks: true });
    return html.replace(/\[(\d{1,2})\]/g, '<sup class="cite">$1</sup>');
  }
}

/** Numbers of the sources cited in an answer, as `[n]`. */
export function citedIndexes(answer: string): Set<number> {
  return new Set([...answer.matchAll(/\[(\d{1,2})\]/g)].map((m) => Number(m[1])));
}
