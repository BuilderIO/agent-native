export function Highlights({ text }: { text: string }) {
  return text.split("**").map((part, index) =>
    index % 2 ? (
      <strong key={index} className="font-normal text-[var(--b-text-primary)]">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
