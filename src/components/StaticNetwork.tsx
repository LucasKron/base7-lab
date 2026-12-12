import { buildStaticNetwork } from "@/lib/network";

/**
 * Rede de pontos estática (SVG), gerada no build e enviada no HTML.
 * Vale sem JavaScript, com movimento reduzido ou se o Canvas falhar.
 * Poucos elementos: linhas e pontos agrupados por opacidade.
 */
export function StaticNetwork() {
  const net = buildStaticNetwork();
  return (
    <svg
      className="bg__static"
      viewBox={`0 0 ${net.width} ${net.height}`}
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
      aria-hidden="true"
    >
      <g stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none">
        {net.lines.map((g) => (
          <path key={`l${g.opacity}`} d={g.d} strokeOpacity={g.opacity} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <g stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none">
        {net.dots.map((g) => (
          <path key={`d${g.opacity}`} d={g.d} strokeOpacity={g.opacity} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
