/** Native focus navigation avoids a second menu state machine. */
export function gamepadMenu(direction: number, activate = false, back = false) {
  const root = [
    ...document.querySelectorAll<HTMLElement>('[role=dialog]'),
  ].find((e) => e.getClientRects().length);
  if (!root) return;
  const controls = [
    ...root.querySelectorAll<HTMLElement>('button,input,select,a[href]'),
  ].filter(
    (e) =>
      e.getClientRects().length && !e.matches(':disabled,[aria-disabled=true]'),
  );
  if (back) {
    const button = controls.find((e) =>
      /ATRÁS|VOLVER A LA PARTIDA|Reanudar/.test(e.textContent ?? ''),
    );
    button?.click();
    return;
  }
  let index = controls.indexOf(document.activeElement as HTMLElement);
  if (direction) {
    index = (index + direction + controls.length) % controls.length;
    controls[index]?.focus();
  } else if (index < 0) controls[0]?.focus();
  if (
    activate &&
    document.activeElement instanceof HTMLElement &&
    document.activeElement.matches(
      'button,input[type=checkbox],input[type=radio]',
    )
  )
    document.activeElement.click();
}
