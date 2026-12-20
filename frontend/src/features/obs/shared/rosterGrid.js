// Keep each character and their equipment in the same cell, in reading order.
export function rosterGrid(count, cellWidth, pitch, gap) {
  const columns = count <= 2 ? 1 : count <= 4 ? 2 : Math.max(3, Math.ceil(Math.sqrt(count)));
  const rows = Math.ceil(count / columns);
  const stride = cellWidth + gap;
  const extraWidth = (columns - 1) * stride;
  // Leave room for badges and the stats signature when two rows replace four.
  const style = columns === 1 ? undefined : {
    height: Math.max(54, 100 * rows / count + 4) + '%',
    marginBlock: 'auto',
  };
  function position(index, offset = 0) {
    const row = Math.floor(index / columns);
    const occupied = Math.min(columns, count - row * columns);
    const x = (index % columns + (columns - occupied) / 2) * stride + offset;
    return `translate(${x} ${row * pitch})`;
  }
  return { rows, columns, extraWidth, style, position };
}
