import type { AdStudioBridgeApi } from '../electron/preload';

declare global {
  interface Window {
    adStudio?: AdStudioBridgeApi;
  }

  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          partition?: string;
          allowpopups?: boolean;
        },
        HTMLElement
      >;
    }
  }
}

export {};
