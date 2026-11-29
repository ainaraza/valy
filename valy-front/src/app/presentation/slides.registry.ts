import { SlideDef } from './slide.model';
import { AccessControlSlide } from './slides/access-control.slide';
import { AgendaSlide } from './slides/agenda.slide';
import { ConfidentialSlide } from './slides/confidential.slide';
import { DemoEmptySlide } from './slides/demo-empty.slide';
import { DemoWithDocsSlide } from './slides/demo-with-docs.slide';
import { EvaluationSlide } from './slides/evaluation.slide';
import { InferenceLeakSlide } from './slides/inference-leak.slide';
import { OtherTrapsSlide } from './slides/other-traps.slide';
import { PersonalDataSlide } from './slides/personal-data.slide';
import { ProblemSlide } from './slides/problem.slide';
import { RagDiagramSlide } from './slides/rag-diagram.slide';
import { ReliabilitySlide } from './slides/reliability.slide';
import { ThanksSlide } from './slides/thanks.slide';
import { TitleSlide } from './slides/title.slide';
import { UploadSlide } from './slides/upload.slide';
import { ValyInternalsSlide } from './slides/valy-internals.slide';

/**
 * The deck, in order. To add a slide: create a component in `slides/`
 * and add it here. The presenter script follows this numbering.
 */
export const SLIDES: readonly SlideDef[] = [
  // 1 · Le RAG
  { title: 'Titre', component: TitleSlide },
  { title: 'Programme', component: AgendaSlide },
  { title: 'Le problème', component: ProblemSlide },
  { title: 'Le RAG en une image', component: RagDiagramSlide },
  { title: 'Valy sous le capot', component: ValyInternalsSlide },
  // 2 · La démo
  { title: 'Démo 1 : sans documents', component: DemoEmptySlide },
  { title: 'Les documents', component: UploadSlide },
  { title: 'Démo 2 : avec documents', component: DemoWithDocsSlide },
  // 3 · Les défis
  { title: 'Défi : données confidentielles', component: ConfidentialSlide },
  { title: 'Défi : fuite par déduction', component: InferenceLeakSlide },
  { title: 'Les autres pièges', component: OtherTrapsSlide },
  // 4 · Les solutions
  { title: 'Contrôle d’accès', component: AccessControlSlide },
  { title: 'Données personnelles', component: PersonalDataSlide },
  { title: 'Fiabiliser les réponses', component: ReliabilitySlide },
  { title: 'Mesurer', component: EvaluationSlide },
  { title: 'Merci', component: ThanksSlide },
];
