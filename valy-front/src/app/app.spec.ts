import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  async function render() {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const drawer = el.querySelector('app-presentation-drawer') as HTMLElement;
    return { fixture, el, drawer };
  }

  function press(key: string) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
  }

  it('starts with the presentation closed and shows the slide counter', async () => {
    const { el, drawer } = await render();
    expect(drawer.classList).not.toContain('open');
    expect(el.querySelector('.status')?.textContent).toContain('1 / 5');
  });

  it('toggles the presentation with the toggle button', async () => {
    const { fixture, el, drawer } = await render();
    const toggle = el.querySelector('.toggle') as HTMLButtonElement;

    toggle.click();
    await fixture.whenStable();
    expect(drawer.classList).toContain('open');

    toggle.click();
    await fixture.whenStable();
    expect(drawer.classList).not.toContain('open');
  });

  it('toggles with P, closes with Escape', async () => {
    const { fixture, drawer } = await render();

    press('p');
    await fixture.whenStable();
    expect(drawer.classList).toContain('open');

    press('Escape');
    await fixture.whenStable();
    expect(drawer.classList).not.toContain('open');
  });

  it('only navigates slides while the presentation is open', async () => {
    const { fixture, el } = await render();

    press('ArrowRight');
    await fixture.whenStable();
    expect(el.querySelector('.status')?.textContent).toContain('1 / 5');

    press('p');
    await fixture.whenStable();
    press('ArrowRight');
    await fixture.whenStable();
    expect(el.querySelector('.status')?.textContent).toContain('2 / 5');
  });
});
