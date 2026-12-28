import { describe, expect, it } from 'bun:test';
import { Marked } from 'marked';
import { markedKatexSafe } from '../src/lib/utils/markedKatexSafe';

function render(md: string): string {
  const parser = new Marked();
  parser.use(markedKatexSafe({ throwOnError: false }));
  return parser.parse(md) as string;
}

describe('markedKatexSafe', () => {
  it('renders inline KaTeX inside parentheses and punctuation (screenshot regression)', () => {
    const input =
      'Rente intra-marjinal ($R_{\\text{intra}}$) bertahan selama biaya total per unit milik Anda ($C_{\\text{saya}}$) tetap di bawah biaya produsen marjinal ($C_{\\text{marjinal}}$) di harga pasar ($P_{\\text{pasar}}$), dengan selisih ($C_{\\text{marjinal}} - C_{\\text{saya}}$).';
    const html = render(input);
    expect(html).toContain('class="katex"');
    expect(html).not.toContain('$R_');
    expect(html).not.toContain('$C_');
    expect(html).not.toContain('$P_');
    expect(html).not.toContain('$');
  });

  it('renders single-line and multi-line display math blocks', () => {
    const single = render('$$R_{\\text{intra}} = (P_{\\text{pasar}} - C_{\\text{saya}}) - (P_{\\text{pasar}} - C_{\\text{marjinal}})$$');
    expect(single).toContain('class="katex-display"');
    expect(single).not.toContain('$$');

    const multi = render('$$\nE[X] = p \\cdot G - (1 - p) \\cdot L\n$$');
    expect(multi).toContain('class="katex-display"');
    expect(multi).not.toContain('$$');
  });

  it('does NOT misparse currency amounts or dollar ranges as KaTeX', () => {
    const cases = [
      'Pendapatan naik dari US$5.000 ke US$8.000 per kapita, atau $100M Offers oleh Alex Hormozi.',
      'Kontrak US$15,5 miliar dan tambahan US$1,3 triliun belanja.',
      'Harga $10 per bulan atau $20 per bulan di AS.',
      'Biaya $100 dan margin $50 per klien.',
    ];
    for (const c of cases) {
      const html = render(c);
      expect(html).not.toContain('class="katex"');
      expect(html).toContain('$');
    }
  });

  it('handles mixed currency and inline math in the same sentence', () => {
    const input = 'Modal awal $100 untuk uji coba dengan rumus ($EV = p \\cdot G - (1 - p) \\cdot L$).';
    const html = render(input);
    expect(html).toContain('$100');
    expect(html).toContain('class="katex"');
    expect(html).not.toContain('$EV');
  });
});
