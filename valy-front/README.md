# Valy front

Angular 21 + Angular Material. A website with a built-in, slide-down presentation.

```bash
npm start        # http://localhost:4200
npm test
npm run lint
npm run build
```

> `.npmrc` sets `legacy-peer-deps=true` to work around an npm 10.9.0 install bug
> (`Cannot read properties of null (reading 'edgesOut')`).

## Using it

- Click **Presentation** in the top bar (or press **P**) to slide the deck down; click again, press **P** or **Esc** to go back to the website.
- In the deck: **← / →**, **PageUp / PageDown** (presenter clickers), **Home / End**.
- The website stays mounted under the deck, so its scroll position and state are kept. The current slide is kept per browser tab, so it survives a reload.

## Structure

```
src/app/
├── app.*                  Shell: composes the two parts, nothing else
├── shell/                 Shell UI (top bar + slide-down panel)
├── presentation/          PART A: the slides       → public API: @presentation
│   ├── slides/            one component per slide
│   ├── slides.registry.ts slide order
│   └── slide.ts           optional <pres-slide heading="…"> layout helper
└── site/                  PART B: the website      → public API: @site
    ├── site.routes.ts     the site's routes
    ├── layout/            header / footer
    └── pages/             pages
```

The two parts are independent. ESLint fails if:

- `presentation/` imports from `site/` or the shell (and vice versa);
- the shell imports anything other than `@presentation` / `@site`.

Selector prefixes: `app-` (shell), `pres-` (presentation), `site-` (website).
They share only the Material theme defined in `src/styles.scss`.

### Add a slide

1. Create a standalone component in `presentation/slides/` (any markup, any Material component, live demos…).
2. Add it to `SLIDES` in `presentation/slides.registry.ts`.

### Add a page

Create a component in `site/pages/` and add a route in `site/site.routes.ts`.

## Assistant page (RAG)

`/assistant` uploads documents to valy-api and answers questions from their content.

```
site/pages/assistant/
├── assistant.ts           page: two panels, provides the store
├── data/
│   ├── rag.models.ts      API types (response envelope, documents, answers)
│   ├── rag-api.ts         HttpClient calls, unwraps the envelope, maps errors to their message
│   └── assistant.store.ts signal store: documents (polled while processing), selection, conversation
├── documents-panel/       drag & drop upload, status, delete, selection to scope the questions
├── chat-panel/            conversation, Markdown answers, [n] citations, expandable sources
└── markdown.pipe.ts       marked → HTML (sanitized by Angular through [innerHTML])
```

The API url comes from `src/environments/environment.ts` (`http://localhost:8000/api/v1`);
production builds use `environment.production.ts` (`/api/v1`, same domain as the front).
Start the API first (see valy-api/README.md).
