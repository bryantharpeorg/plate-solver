import type { StackView } from "../api";

export function StackSaves({ stack }: { stack?: StackView }) {
  if (stack?.state !== "ended" || (!stack.preview && !stack.files?.fits)) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {stack.preview && (
        <a className="button" href="/api/imaging/stack/preview.jpg" download={`${stack.id}.jpg`}>
          Save picture
        </a>
      )}
      {stack.files?.fits && (
        <a className="button" href="/api/imaging/stack/stack.fits" download={`${stack.id}.fits`}>
          Save stack (FITS)
        </a>
      )}
    </div>
  );
}
