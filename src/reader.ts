import type { Suggestions } from './extract';

export function createReader(form: HTMLFormElement, updateFields: () => void) {
  const status = document.getElementById('reading-status')!;
  const manual = document.getElementById('manual-entry')!;
  const edited = new Set<string>();
  const suggested = new Set<string>();
  let current: AbortController | undefined;

  function field(name: string) {
    return form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
  }

  form.addEventListener('input', event => {
    const name = (event.target as HTMLInputElement).name;
    edited.add(name);
    if (name.startsWith('return') || name === 'deliveryDate') edited.add('returnType');
  });

  function cancel() {
    current?.abort();
    current = undefined;
    manual.hidden = true;
    status.textContent = '';
  }

  manual.addEventListener('click', () => {
    cancel();
    field('shop').focus();
  });

  function fill(name: string, value: string | undefined) {
    if (!value || edited.has(name) || field(name).value) return;
    field(name).value = value;
    suggested.add(name);
  }

  function apply(result: Suggestions) {
    fill('shop', result.shop);
    fill('purchaseDate', result.purchaseDate);
    fill('amount', result.amount);
    fill('currency', result.currency);
    if (!edited.has('returnType') && field('returnType').value === 'unknown') {
      const period = result.period;
      if (result.returnDate || period) {
        field('returnType').value = result.returnDate ? 'date' : period!.kind;
        suggested.add('returnType');
        fill('returnDate', result.returnDate);
        if (period?.kind === 'months') fill('returnMonths', String(period.months));
        else if (period) fill('returnDays', String(period.days));
      }
    }
    updateFields();
    status.textContent = result.ambiguousDate && !field('purchaseDate').value
      ? 'Check the purchase date on your bill.'
      : suggested.size ? 'Check the details against your bill.' : 'Some details couldn’t be read. Enter them below.';
  }

  async function start(image: Blob) {
    cancel();
    for (const name of suggested) {
      if (!edited.has(name)) field(name).value = name === 'returnType' ? 'unknown' : '';
    }
    suggested.clear();
    updateFields();
    const controller = new AbortController();
    current = controller;
    manual.hidden = false;
    status.textContent = 'Reading bill…';
    const timer = setTimeout(() => {
      if (current === controller) {
        cancel();
        status.textContent = 'Reading took too long. Enter the details below.';
      }
    }, 30000);
    try {
      const { readImage } = await import('./ocr');
      const result = await readImage(image, controller.signal);
      if (current === controller) apply(result);
    } catch {
      if (current === controller) status.textContent = 'The bill reader couldn’t start or finish. Try again or enter the details below.';
    } finally {
      clearTimeout(timer);
      if (current === controller) {
        current = undefined;
        manual.hidden = true;
      }
    }
  }

  return {
    start,
    stop() {
      cancel();
      edited.clear();
      suggested.clear();
    },
  };
}
