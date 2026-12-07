import { ar } from '../i18n/ar';

const symbols = [';', '{', '}', '(', ')', '<', '>', '"', '#', '::', '=', '<<', '>>', 'endl'];

export default function SymbolsBar({ onSymbol }: { onSymbol: (symbol: string) => void }) {
  return (
    <div className="symbols-bar" data-spotlight="symbols_bar" aria-label={ar.symbols}>
      <span className="symbols-title">{ar.symbols}</span>
      <div className="symbols-scroll" dir="ltr">
        {symbols.map((symbol) => (
          <button key={symbol} onClick={() => onSymbol(symbol)} aria-label={`إدراج ${symbol}`}>{symbol}</button>
        ))}
      </div>
    </div>
  );
}
