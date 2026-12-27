/** خطوط الدائرة المأخوذة من شعار الكلية، تسري فيها نبضات ضوء. */
const paths = [
  'M0 40 H90 L120 70 H190', 'M0 100 H60 L84 124 H170', 'M0 170 H110 L130 150 H210',
  'M400 30 H300 L270 60 H220', 'M400 120 H330 L306 96 H240', 'M400 180 H290 L262 152 H200',
];

export default function CircuitTraces() {
  return (
    <svg className="circuit" viewBox="0 0 400 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {paths.map((d, index) => (
        <g key={d} style={{ animationDelay: `${index * -0.9}s` }}>
          <path className="circuit__wire" d={d} />
          <path className="circuit__pulse" d={d} pathLength={100} style={{ animationDelay: `${index * -0.9}s` }} />
        </g>
      ))}
    </svg>
  );
}
