import { RefreshSelectionGuard } from '../src/context/refreshSelection';

describe('protección de refrescos por selección', () => {
  test('rechaza el resultado del libro anterior aunque todavía no empiece otro refresco', () => {
    const guard = new RefreshSelectionGuard({ ledgerId: 'personal', month: '2026-10' });
    const personalRequest = guard.begin();

    guard.setLedger('business');

    expect(guard.isCurrent(personalRequest)).toBe(false);
  });

  test('solo el refresco más reciente de la selección actual puede publicar datos', () => {
    const guard = new RefreshSelectionGuard({ ledgerId: 'business', month: '2026-10' });
    const first = guard.begin();
    const second = guard.begin();

    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
    guard.setMonth('2026-11');
    expect(guard.isCurrent(second)).toBe(false);
  });
});
