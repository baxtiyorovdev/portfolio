import "react";

// Allow CSS custom properties in style={{ "--accent": … }}.
declare module "react" {
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
}
