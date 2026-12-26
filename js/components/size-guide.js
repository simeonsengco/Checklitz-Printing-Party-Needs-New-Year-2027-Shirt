import { SIZE_GUIDE_ROWS } from '../data.js';
import { icon } from '../icons.js';

export function mountSizeGuide(container, ctx) {
  let isOpen = false;

  const root = document.createElement('div');
  root.className = 'overlay modal-overlay size-guide-overlay';
  root.hidden = true;
  container.appendChild(root);

  root.innerHTML = `
    <div class="modal-card size-guide-card" role="dialog" aria-modal="true" aria-labelledby="size-guide-title">
      <div class="size-guide-head">
        <div>
          <h2 id="size-guide-title" class="size-guide-title">Unisex T-Shirt Size Guide</h2>
          <p class="size-guide-sub">Standard Asian / Philippine unisex crewneck measurements (±0.5&quot; tolerance).</p>
        </div>
        <button type="button" class="icon-btn icon-btn-bordered" data-size-guide="close" aria-label="Close size guide">${icon('x', 'i-16')}</button>
      </div>

      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Chest (in)</th>
              <th>Length (in)</th>
              <th>Shoulder</th>
              <th>Chest / Length (cm)</th>
            </tr>
          </thead>
          <tbody>
            ${SIZE_GUIDE_ROWS.map(
              (row) => `
                <tr>
                  <td class="cell-strong">${row.size}</td>
                  <td>${row.chestIn}</td>
                  <td>${row.lengthIn}</td>
                  <td>${row.shoulderIn}</td>
                  <td class="cell-muted">${row.chestCm} / ${row.lengthCm}</td>
                </tr>`
            ).join('')}
          </tbody>
        </table>
      </div>

      <p class="size-guide-tip">Fit Tip: For a relaxed streetwear drape, especially on our 2027 Club tees, consider sizing up one size.</p>
    </div>
  `;

  function open() {
    isOpen = true;
    root.hidden = false;
    requestAnimationFrame(() => {
      if (isOpen) root.classList.add('is-open');
    });
  }

  function close() {
    isOpen = false;
    root.hidden = true;
    root.classList.remove('is-open');
  }

  root.addEventListener('click', (event) => {
    if (event.target === root || event.target.closest('[data-size-guide="close"]')) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) close();
  });

  return { open, close, update() {} };
}
