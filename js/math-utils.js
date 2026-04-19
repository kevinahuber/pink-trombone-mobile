export function clamp(number, min, max) {
  if (number < min) return min;
  else if (number > max) return max;
  else return number;
}

export function moveTowards(current, target, amountUp, amountDown) {
  if (amountDown === undefined) amountDown = amountUp;
  if (current < target) return Math.min(current + amountUp, target);
  else return Math.max(current - amountDown, target);
}

export function gaussian() {
  let s = 0;
  for (let c = 0; c < 16; c++) s += Math.random();
  return (s - 8) / 4;
}
