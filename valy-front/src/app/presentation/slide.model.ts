import { Type } from '@angular/core';

/** One entry of the deck: any standalone component can be a slide. */
export interface SlideDef {
  /** Short label, used for accessibility and tooltips. */
  title: string;
  component: Type<unknown>;
}

/** Where the deck currently is. Exposed so a host can display it. */
export interface SlidePosition {
  /** Zero-based index of the current slide. */
  index: number;
  total: number;
  title: string;
}
