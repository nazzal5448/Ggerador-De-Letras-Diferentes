let curText = '';
let toastTimer;

// Helper to escape HTML tags
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Character mapping helper
function mapChar(c, font) {
  const code = c.codePointAt(0);
  if (code >= 65 && code <= 90 && font.upper && font.upper.length > code - 65) {
    return font.upper[code - 65] || c;
  }
  if (code >= 97 && code <= 122 && font.lower && font.lower.length > code - 97) {
    return font.lower[code - 97] || c;
  }
  return c;
}

// Full text conversion helper
function convertText(text, font) {
  if (!text) return '';
  const chars = Array.from(text);
  const type = font.type || 'direct';

  if (type === 'keycap') {
    const sep = font.separator || '';
    return chars.map(c => mapChar(c, font)).join(sep);
  }
  if (type === 'separator') {
    const sep2 = font.separator || '';
    return chars.map((c, i) => mapChar(c, font) + (i < chars.length - 1 ? sep2 : '')).join('');
  }
  if (type === 'per_letter_wrap') {
    const lp = font.letterPrefix || '';
    const ls = font.letterSuffix || '';
    const ts = font.trailSuffix || '';
    return chars.map(c => lp + mapChar(c, font) + ls).join('') + ts;
  }

  // Default "direct" or "prefixed" style
  const conv = chars.map(c => mapChar(c, font)).join('');
  const hasLower = /[a-z]/.test(text);
  const hasUpper = /[A-Z]/.test(text);
  let pre = '';
  let suf = '';

  if (hasLower && !hasUpper && font.lTextPrefix) {
    pre = font.lTextPrefix;
    suf = font.lTextSuffix || '';
  } else {
    pre = font.textPrefix || '';
    suf = font.textSuffix || '';
  }
  return pre + conv + suf;
}

// Render grid elements
function initGrid() {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';

  FONTS.forEach((font, i) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.setAttribute('data-index', i);
    card.setAttribute('data-name', font.name.toLowerCase());

    const previewText = font.name;
    const styledName = convertText(previewText, font) || font.name;

    card.innerHTML = `
      <div class="card-header">
        <span class="card-num">#${i + 1}</span>
        <span class="card-name">${escHtml(font.name)}</span>
      </div>
      <div class="card-preview" id="p-${i}"><span class="placeholder">${escHtml(styledName)}</span></div>
      <div class="card-actions">
        <button class="copy-btn" id="btn-${i}">
          <span>📋</span> Copy
        </button>
      </div>
    `;

    // Click on card triggers copy
    card.addEventListener('click', () => {
      copyFont(i);
    });

    grid.appendChild(card);
  });
}

// Update all card previews when text changes
function updatePreviews() {
  FONTS.forEach((font, i) => {
    const el = document.getElementById(`p-${i}`);
    if (!el) return;

    if (curText) {
      const converted = convertText(curText, font);
      el.innerHTML = escHtml(converted);
    } else {
      // Revert to placeholder when empty
      const styledName = convertText(font.name, font) || font.name;
      el.innerHTML = `<span class="placeholder">${escHtml(styledName)}</span>`;
    }
  });
}

// Copy helper
function copyFont(idx) {
  const font = FONTS[idx];
  const textToCopy = curText ? convertText(curText, font) : (convertText(font.name, font) || font.name);

  const done = () => {
    const card = document.querySelector(`.card[data-index="${idx}"]`);
    const btn = document.getElementById(`btn-${idx}`);
    
    if (card) {
      card.classList.add('copied');
      setTimeout(() => card.classList.remove('copied'), 1400);
    }
    
    if (btn) {
      btn.classList.add('copied');
      btn.innerHTML = '<span>✓</span> Copied!';
      setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = '<span>📋</span> Copy';
      }, 1400);
    }
    
    showToast();
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).then(done).catch(() => fallbackCopy(textToCopy, done));
  } else {
    fallbackCopy(textToCopy, done);
  }
}

// Fallback copy
function fallbackCopy(text, callback) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  ta.style.top = '0';
  ta.style.left = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch (err) {
    console.error('Fallback copy failed', err);
  }
  document.body.removeChild(ta);
  callback();
}

// Show popup toast
function showToast() {
  const toast = document.getElementById('toast');
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 1800);
}

// Main event listeners
document.addEventListener('DOMContentLoaded', () => {
  initGrid();

  const inputText = document.getElementById('inputText');
  const charCount = document.getElementById('charCount');
  const clearBtn = document.getElementById('clearBtn');
  const searchBar = document.getElementById('searchBar');
  const visibleCount = document.getElementById('visibleCount');
  const bttBtn = document.getElementById('bttBtn');
  const gridContainer = document.getElementById('grid');

  // Input event handler
  inputText.addEventListener('input', function() {
    curText = this.value;
    charCount.textContent = curText.length;
    updatePreviews();
  });

  // Clear button handler
  clearBtn.addEventListener('click', () => {
    inputText.value = '';
    curText = '';
    charCount.textContent = '0';
    updatePreviews();
    inputText.focus();
  });

  // Search event handler
  searchBar.addEventListener('input', function() {
    const q = this.value.toLowerCase().trim();
    const cards = document.querySelectorAll('.card');
    let count = 0;

    cards.forEach(card => {
      const name = card.getAttribute('data-name') || '';
      const matches = !q || name.includes(q);
      if (matches) {
        card.style.display = 'flex';
        count++;
      } else {
        card.style.display = 'none';
      }
    });

    visibleCount.textContent = count;

    // Handle empty state
    let emptyState = document.getElementById('empty-state-el');
    if (count === 0) {
      if (!emptyState) {
        emptyState = document.createElement('div');
        emptyState.id = 'empty-state-el';
        emptyState.className = 'empty-state';
        emptyState.innerHTML = `
          <p>🔍 No styles found for "<strong>${escHtml(q)}</strong>"</p>
          <small>Try: bold, italic, gothic, bubble, stars...</small>
        `;
        gridContainer.appendChild(emptyState);
      }
    } else if (emptyState) {
      emptyState.remove();
    }
  });

  // Back to top scroll handler
  gridContainer.addEventListener('scroll', () => {
    if (gridContainer.scrollTop > 200) {
      bttBtn.classList.add('show');
    } else {
      bttBtn.classList.remove('show');
    }
  });

  bttBtn.addEventListener('click', () => {
    gridContainer.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
});
