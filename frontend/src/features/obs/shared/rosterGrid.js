// Keep each character and their equipment in the same cell, in reading order.
export function rosterGrid(count, cellWidth, pitch, gap, statsWidth = 0) {
  // On a 16:9 source a wide equipment cell plus the statistics rail can
  // make three short rows larger on screen than two very wide ones.
  let columns = count <= 2 ? 1 : Math.ceil(Math.sqrt(count));
  if (count > 4 && statsWidth) {
    const span = n => Math.max(statsWidth + n * (cellWidth + gap), Math.ceil(count / n) * pitch * 16 / 9);
    while (columns > 2 && span(columns - 1) < span(columns)) columns--;
  }
  const rows = Math.ceil(count / columns);
  const stride = cellWidth + gap;
  const extraWidth = (columns - 1) * stride;
  function position(index, offset = 0) {
    const row = Math.floor(index / columns);
    const occupied = Math.min(columns, count - row * columns);
    const x = (index % columns + (columns - occupied) / 2) * stride + offset;
    return `translate(${x} ${row * pitch})`;
  }
  return { rows, columns, extraWidth, position };
}
