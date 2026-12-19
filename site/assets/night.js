export function setupNight(words, openWord) {
  const night = document.getElementById('night');
  const entry = document.getElementById('night-entry');
  const pause = document.getElementById('pause-night');
  const stream = document.getElementById('stream');
  const detail = document.getElementById('word-dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches;
  let frame;
  let lastTime;
  let lanes = [];
  let deck = [];
  let keyboardFocus = false;

  function nextWord() {
    if (!deck.length) deck = [...words];
    const index = Math.floor(Math.random() * deck.length);
    const word = deck[index];
    deck[index] = deck[deck.length - 1];
    deck.pop();
    return word;
  }

  function fill(button) {
    const word = nextWord();
    const tint = Math.random();
    button.className = tint < .15 ? 'warm' : tint < .35 ? 'cool' : '';
    button.textContent = word.form;
    button.dataset.id = word.id;
    button.setAttribute('aria-label', word.form + '、' + word.meanings.join('、'));
    button.style.marginInline = Math.round(14 + Math.random() * 36) + 'px';
  }

  function layout() {
    if (!night.open) return;
    keyboardFocus = false;
    stream.replaceChildren();
    const width = stream.clientWidth;
    const count = Math.max(2, Math.round(stream.clientHeight / (width < 600 ? 100 : 130)));
    const height = stream.clientHeight / count;
    lanes = [];
    for (let i = 0; i < count; i++) {
      const row = document.createElement('div');
      const direction = i % 2 ? 1 : -1;
      const depth = [.42, .74, .54, .86, .48, .65, .38][i % 7];
      row.className = 'night-row';
      row.style.height = height + 'px';
      row.style.fontSize = height * depth * 1.2 + 'px';
      row.style.setProperty('--light', .18 + depth * .85);
      stream.append(row);
      // Keep spare words beyond both edges so wrapping never leaves a gap.
      const slots = Math.ceil(width / 62) + 7;
      for (let j = 0; j < slots; j++) {
        const button = document.createElement('button');
        fill(button);
        row.append(button);
      }
      const speed = (28 + depth * 65 + Math.random() * 30) * .75;
      lanes.push({row, direction, speed, offset: Math.random() * 100});
    }
    for (const lane of lanes) {
      lane.step = firstWidth(lane.row);
      lane.offset += lane.step;
      position(lane);
    }
  }

  function firstWidth(row) {
    // Only the recycled word and its own two margins move the remaining words.
    const first = row.firstElementChild;
    return first.getBoundingClientRect().width + 2 * parseFloat(first.style.marginInline);
  }

  function position(lane) {
    lane.row.style.transform = 'translate3d(' + -lane.offset + 'px,0,0)';
  }

  function animate(time) {
    const seconds = Math.max(0, Math.min((time - lastTime) / 1000, .05));
    lastTime = time;
    if (!paused && !detail.open && !keyboardFocus) {
      for (const lane of lanes) {
        const row = lane.row;
        lane.offset -= lane.direction * lane.speed * seconds;
        if (lane.direction < 0 && lane.offset >= lane.step) {
          const first = row.firstElementChild;
          lane.offset -= lane.step;
          fill(first);
          row.append(first);
          lane.step = firstWidth(row);
        } else if (lane.offset <= 0) {
          const last = row.lastElementChild;
          fill(last);
          row.prepend(last);
          lane.step = firstWidth(row);
          lane.offset += lane.step;
        }
        position(lane);
      }
    }
    frame = requestAnimationFrame(animate);
  }

  function updatePause() {
    pause.textContent = paused ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label', paused ? '再生' : '一時停止');
  }

  // Keep keyboard navigation within the words currently visible on screen.
  night.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    for (const word of stream.querySelectorAll('button')) {
      const bounds = word.getBoundingClientRect();
      word.tabIndex = bounds.left >= 0 && bounds.right <= stream.clientWidth ? 0 : -1;
    }
  });
  stream.onfocusin = event => { keyboardFocus = event.target.matches(':focus-visible'); };
  stream.onfocusout = () => { keyboardFocus = false; };
  detail.addEventListener('close', () => {
    if (night.open && stream.contains(document.activeElement)) pause.focus({preventScroll: true});
  });

  entry.hidden = false;
  entry.onclick = async () => {
    night.showModal();
    keyboardFocus = false;
    updatePause();
    await document.fonts.ready;
    if (!night.open) return;
    cancelAnimationFrame(frame);
    layout();
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
    window.addEventListener('resize', layout);
  };
  pause.onclick = () => {
    paused = !paused;
    updatePause();
  };
  document.getElementById('leave-night').onclick = () => night.close();
  night.onclose = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', layout);
    stream.replaceChildren();
    lanes = [];
  };
  stream.onclick = event => {
    const id = event.target.dataset.id;
    if (id) openWord(id);
  };
}
