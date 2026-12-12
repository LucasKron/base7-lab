export function PreviewNotice({ text }: { text: string }) {
  return (
    <p className="preview-notice" role="note">
      {text}
    </p>
  );
}
