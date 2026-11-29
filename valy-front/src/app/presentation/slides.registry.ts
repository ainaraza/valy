import { SlideDef } from './slide.model';
import { AgendaSlide } from './slides/agenda.slide';
import { LiveDemoSlide } from './slides/live-demo.slide';
import { ProblemSolutionSlide } from './slides/problem-solution.slide';
import { ThanksSlide } from './slides/thanks.slide';
import { TitleSlide } from './slides/title.slide';

/**
 * The deck, in order. To add a slide: create a component in `slides/`
 * and add it here.
 */
export const SLIDES: readonly SlideDef[] = [
  { title: 'Title', component: TitleSlide },
  { title: 'Agenda', component: AgendaSlide },
  { title: 'Problem → Solution', component: ProblemSolutionSlide },
  { title: 'Live demo', component: LiveDemoSlide },
  { title: 'Thank you', component: ThanksSlide },
];
