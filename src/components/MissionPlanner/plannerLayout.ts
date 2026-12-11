// Read the target dimensions from CSS. During a transition the panel itself is still moving.
export function readPlannerLayout(element: HTMLElement) {
  const style = getComputedStyle(element);
  const number = (name: string) => parseFloat(style.getPropertyValue(name));
  return {
    docked: style.getPropertyValue('--planner-dock').trim() === 'bottom',
    width: number('--planner-width'),
    padding: number('--map-padding'),
    collapsedHeight: number('--planner-mobile-bar-height') + (number('--safe-area-bottom') || 0),
    halfHeight: Math.round(window.innerHeight * number('--planner-mobile-half-vh') / 100),
  };
}
