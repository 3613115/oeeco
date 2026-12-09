export function Wordmark({ reverse = false }: { reverse?: boolean }) {
  return (
    <img
      className="oeeco-wordmark"
      src={reverse ? "/brand/oeeco-wordmark-white.png" : "/brand/oeeco-wordmark.png"}
      width={496}
      height={100}
      alt="oeeco"
    />
  );
}
