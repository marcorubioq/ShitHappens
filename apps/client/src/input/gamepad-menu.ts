function adjust(control: HTMLInputElement, step: number) {
  const previous = control.value;
  if (control.type === 'range') step *= 5;
  control.stepUp(step);
  const next = control.value;
  if (next === previous) return false;
  control.value = previous;
  // Use the native setter so React observes the input event.
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.call(control, next);
  control.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

function neighbor(
  current: HTMLElement,
  controls: HTMLElement[],
  x: number,
  y: number,
) {
  const a = current.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let bestPriority = Infinity;
  let bestCost = Infinity;
  for (const control of controls) {
    if (control === current) continue;
    const b = control.getBoundingClientRect();
    const dx = b.left + b.width / 2 - a.left - a.width / 2;
    const dy = b.top + b.height / 2 - a.top - a.height / 2;
    const forward = x * dx + y * dy;
    if (Math.abs(forward) < 2) continue;
    const aligned = x
      ? Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)
      : Math.min(a.right, b.right) > Math.max(a.left, b.left);
    // Keep horizontal movement on a row, including when wrapping past its edge.
    const priority =
      forward > 0 ? (aligned ? 0 : x ? 2 : 1) : aligned ? (x ? 1 : 2) : 3;
    const cost = forward + Math.abs(x ? dy : dx) * (forward > 0 ? 0.65 : 2);
    if (
      priority < bestPriority ||
      (priority === bestPriority && cost < bestCost)
    ) {
      best = control;
      bestPriority = priority;
      bestCost = cost;
    }
  }
  const index = controls.indexOf(current);
  return best ?? controls[(index + x + y + controls.length) % controls.length];
}

export function createGamepadMenu() {
  let held = 0,
    repeat = 0;
  let screen = '';
  let selected: HTMLElement | undefined;
  function highlight(control?: HTMLElement) {
    if (selected !== control) selected?.removeAttribute('data-pad-focus');
    selected = control;
    if (!control) return;
    control.dataset.padFocus = 'true';
    control.focus({ preventScroll: true });
    control.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  return {
    reset() {
      highlight();
      held = 0;
      screen = '';
    },
    update(
      horizontal: number,
      vertical: number,
      activate: boolean,
      back: boolean,
    ) {
      const root = [...document.querySelectorAll<HTMLElement>('[role=dialog]')]
        .reverse()
        .find((e) => e.getClientRects().length);
      if (!root) return;
      const key = root.dataset.screen ?? root.getAttribute('aria-label') ?? '';
      const changed = screen !== key;
      screen = key;
      const horizontalAxis = Math.abs(horizontal) > Math.abs(vertical);
      const axis = horizontalAxis ? horizontal : vertical;
      const direction =
        Math.abs(axis) >= 0.5 ? Math.sign(axis) * (horizontalAxis ? 1 : 2) : 0;
      const now = performance.now();
      const move = direction && (direction !== held || now >= repeat);
      if (move) repeat = now + (direction === held ? 150 : 380);
      held = direction;
      if (
        !changed &&
        !move &&
        !activate &&
        !back &&
        selected?.isConnected &&
        !selected.matches(':disabled') &&
        document.activeElement === selected
      )
        return;
      const controls = [
        ...root.querySelectorAll<HTMLElement>(
          'button,input,select,summary,a[href]',
        ),
      ].filter(
        (e) =>
          e.getClientRects().length &&
          !e.matches(':disabled,[aria-disabled=true],.steps button'),
      );
      if (back) {
        const backButton =
          controls.find((control) => control.dataset.menuAction === 'back') ??
          controls.find((control) =>
            /ATR.S|VOLVER A LA PARTIDA|Reanudar|Cerrar marcador/i.test(
              control.getAttribute('aria-label') || control.textContent || '',
            ),
          );
        backButton?.click();
        return;
      }
      let current = document.activeElement as HTMLElement;
      if (changed || !controls.includes(current)) {
        const first =
          controls.find((control) =>
            control.matches('[aria-checked=true],[aria-pressed=true]'),
          ) ?? controls[0];
        if (!first) return;
        highlight(first);
        current = first;
      } else if (selected !== current) highlight(current);
      if (activate) {
        const next = controls.find((control) =>
          /^(next|start)$/.test(control.dataset.menuAction ?? ''),
        );
        // The last step only points at the start button: a match never begins
        // by accident from a character card or a number.
        const advance = () =>
          next?.dataset.menuAction === 'start'
            ? highlight(next)
            : next?.click();
        if (
          next &&
          current.matches(
            '[role=radio][aria-checked=true],[aria-pressed=true],input[type=number]',
          )
        ) {
          advance();
        } else if (
          current.matches(
            'button,summary,a,input[type=checkbox],input[type=radio]',
          )
        ) {
          current.click();
        } else if (
          next &&
          !current.matches('input[type=text],input:not([type])')
        )
          advance();
        return;
      }
      if (!move) return;
      const x = horizontalAxis ? Math.sign(axis) : 0;
      const y = horizontalAxis ? 0 : Math.sign(axis);
      if (
        x &&
        current instanceof HTMLInputElement &&
        current.matches('[type=range]') &&
        adjust(current, x)
      ) {
        return;
      }
      highlight(neighbor(current, controls, x, y) ?? current);
    },
  };
}
