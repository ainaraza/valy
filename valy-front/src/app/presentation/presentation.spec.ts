import { TestBed } from '@angular/core/testing';
import { Presentation } from './presentation';
import { SLIDES } from './slides.registry';

describe('Presentation', () => {
  beforeEach(() => sessionStorage.clear());

  async function render() {
    const fixture = TestBed.createComponent(Presentation);
    await fixture.whenStable();
    return { fixture, deck: fixture.componentInstance };
  }

  it('starts on the first slide', async () => {
    const { deck } = await render();
    expect(deck.position()).toEqual({ index: 0, total: SLIDES.length, title: SLIDES[0].title });
  });

  it('stays within bounds', async () => {
    const { deck } = await render();
    deck.previous();
    expect(deck.position().index).toBe(0);

    deck.goTo(SLIDES.length + 10);
    expect(deck.position().index).toBe(SLIDES.length - 1);
    deck.next();
    expect(deck.position().index).toBe(SLIDES.length - 1);
  });

  it('renders the current slide component', async () => {
    const { fixture, deck } = await render();
    deck.next();
    await fixture.whenStable();
    const host = fixture.nativeElement.querySelector('.slide-host') as HTMLElement;
    expect(host.getAttribute('aria-label')).toBe(`Slide 2: ${SLIDES[1].title}`);
  });

  it('ignores the keyboard when inactive', async () => {
    const { fixture, deck } = await render();
    fixture.componentRef.setInput('active', false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(deck.position().index).toBe(0);
  });

  it('restores the current slide after a reload', async () => {
    const first = await render();
    first.deck.goTo(3);
    await first.fixture.whenStable();
    first.fixture.destroy();

    const second = await render();
    expect(second.deck.position().index).toBe(3);
  });
});
