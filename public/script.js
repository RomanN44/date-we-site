'use strict';

// --- Фоновые сердечки ---
(function spawnHearts() {
  const layer = document.querySelector('.hearts');
  const emojis = ['💕', '💗', '💓', '💞', '🌸', '✨'];
  const count = 14;
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    s.style.left = Math.random() * 100 + 'vw';
    s.style.fontSize = 14 + Math.random() * 22 + 'px';
    s.style.animationDuration = 9 + Math.random() * 12 + 's';
    s.style.animationDelay = Math.random() * 12 + 's';
    layer.appendChild(s);
  }
})();

// --- Состояние выбора ---
const state = {
  time: null,
  mood: null,
  directions: new Set(),
};

// Одиночный выбор (чипсы)
document.querySelectorAll('.chips').forEach((group) => {
  const key = group.dataset.group; // 'time' | 'mood'
  group.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const already = chip.classList.contains('selected');
      group.querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
      if (already) {
        state[key] = null;
      } else {
        chip.classList.add('selected');
        state[key] = chip.dataset.value;
      }
    });
  });
});

// Мультивыбор (карточки направлений)
document.querySelectorAll('.cards .dcard').forEach((card) => {
  card.addEventListener('click', () => {
    const v = card.dataset.value;
    if (state.directions.has(v)) {
      state.directions.delete(v);
      card.classList.remove('selected');
    } else {
      state.directions.add(v);
      card.classList.add('selected');
    }
  });
});

// --- Форматирование даты в человеческий вид ---
function prettyDate(value) {
  if (!value) return '';
  const d = new Date(value + 'T00:00:00');
  if (isNaN(d)) return value;
  return d.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

// --- Отправка ---
const form = document.getElementById('date-form');
const btn = document.getElementById('submit-btn');
const errorMsg = document.getElementById('error-msg');
const success = document.getElementById('success');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorMsg.textContent = '';

  const dateRaw = document.getElementById('date').value;
  const idea = document.getElementById('idea').value.trim();

  const payload = {
    name: document.getElementById('name').value.trim(),
    date: prettyDate(dateRaw),
    time: state.time,
    directions: Array.from(state.directions),
    mood: state.mood,
    idea,
    avoid: document.getElementById('avoid').value.trim(),
  };

  // Мягкая валидация: нужно хоть что-то содержательное
  if (!dateRaw && payload.directions.length === 0 && !idea) {
    errorMsg.textContent = 'Выбери хотя бы дату или направление 💗';
    return;
  }

  btn.disabled = true;
  const label = btn.querySelector('.submit-text');
  const oldLabel = label.textContent;
  label.textContent = 'Отправляю...';

  try {
    const res = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      success.hidden = false;
    } else {
      throw new Error(data.error || 'Ошибка отправки');
    }
  } catch (err) {
    errorMsg.textContent = err.message || 'Не удалось отправить. Попробуй ещё раз.';
    btn.disabled = false;
    label.textContent = oldLabel;
  }
});
