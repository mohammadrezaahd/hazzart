declare module 'page-flip/dist/js/page-flip.module.js' {
  export interface PageFlipEvent {
    data: number | string | boolean | object;
    object: PageFlip;
  }

  export class PageFlip {
    constructor(element: HTMLElement, settings: Record<string, number | string | boolean>);
    on(eventName: string, callback: (event: PageFlipEvent) => void): this;
    off(eventName: string): void;
    loadFromImages(images: string[]): void;
    updateFromImages(images: string[]): void;
    turnToPage(page: number): void;
    flip(page: number, corner?: 'top' | 'bottom'): void;
    flipNext(corner?: 'top' | 'bottom'): void;
    flipPrev(corner?: 'top' | 'bottom'): void;
    getCurrentPageIndex(): number;
    destroy(): void;
  }
}
