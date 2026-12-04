import type { ComponentProps } from "react";

interface Props extends Omit<ComponentProps<"a">, "href" | "onClick"> {
  href: string;
  onNavigate: (href: string) => void;
}

// Keep native anchors for new tabs and modified presses, as the top bar does.
export function PageLink({ href, onNavigate, ...anchor }: Props) {
  return (
    <a
      {...anchor}
      href={href}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onNavigate(href);
      }}
    />
  );
}
