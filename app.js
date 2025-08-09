// --- STORAGE ---
const STORAGE_KEYS = { cart: 'eshop_cart', favorites: 'eshop_favorites' };
function saveStorage(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function loadStorage(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }

// --- STATE ---
let cart = loadStorage(STORAGE_KEYS.cart, []);
let favorites = new Set(loadStorage(STORAGE_KEYS.favorites, []));
let isCheckingOut = false;

// --- DOM ---
const cartModal = document.getElementById('cartModal');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalFooter = document.getElementById('modal-footer');
const cartCountBadge = document.getElementById('cart-count');
const favoritesCountBadge = document.getElementById('favorites-count');
const searchBox = document.getElementById('search-box');
const navMenu = document.getElementById('nav-menu');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const cartButton = document.getElementById('cart-button');
const favoritesButton = document.getElementById('favorites-button');

// --- UTILS ---
function formatMoney(n) { return `$${Number(n || 0).toFixed(2)}`; }
function getActiveCategoryElement() { return document.querySelector('.category-content.active'); }
function getProductCardData(card) {
  return { id: card.dataset.id, name: card.dataset.name, price: parseFloat(card.dataset.price || '0') };
}

// --- COUNTS & HEART STATES ---
function updateCartCount() {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  cartCountBadge.textContent = totalItems;
  saveStorage(STORAGE_KEYS.cart, cart);
}
function updateFavoritesCount() {
  favoritesCountBadge.textContent = favorites.size;
  saveStorage(STORAGE_KEYS.favorites, Array.from(favorites));
}
function applyFavoritedHearts() {
  document.querySelectorAll('.product-card').forEach(card => {
    const heart = card.querySelector('.action-icon .fa-heart');
    if (!heart) return;
    if (favorites.has(card.dataset.id)) heart.classList.add('favorited');
    else heart.classList.remove('favorited');
  });
}

// --- CATEGORY TABS ---
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveCategory(btn.dataset.category, { fromTab: true });
  });
});

// --- CATEGORY SWITCH HELPERS ---
function setActiveCategory(category, opts = {}) {
  // Toggle active section
  const allSections = document.querySelectorAll('.category-content');
  allSections.forEach(x => x.classList.remove('active'));
  const section = document.getElementById(category);
  if (section) section.classList.add('active');

  // Update tabs selection if exists
  const allTabs = document.querySelectorAll('.tab-btn');
  allTabs.forEach(b => b.classList.remove('active'));
  const tabBtn = document.querySelector(`.tab-btn[data-category="${category}"]`);
  if (tabBtn) tabBtn.classList.add('active');

  // Scroll to products and apply filter
  document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  applySearchFilter(searchBox?.value?.trim() || '');
}
function resolveCategoryFromText(text) {
  const t = (text || '').toLowerCase();
  if (t.includes('men')) return 'men';
  if (t.includes('women')) return 'women';
  if (t.includes('kid') || t.includes('child')) return 'kids';
  if (t.includes('elect')) return 'electronics';
  if (t.includes('home') || t.includes('kitchen') || t.includes('furn')) return 'home';
  if (t.includes('sport') || t.includes('outdoor')) return 'sports';
  if (t.includes('deal') || t.includes('offer') || t.includes('clearance') || t.includes('flash')) return 'deals';
  if (t.includes('new')) return 'new';
  return null;
}

// --- SEARCH ---
let searchTimer = null;
if (searchBox) {
  searchBox.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => applySearchFilter(searchBox.value.trim()), 150);
  });
}
function applySearchFilter(query) {
  const gridRoot = getActiveCategoryElement()?.querySelector('.products-grid');
  if (!gridRoot) return;
  const cards = Array.from(gridRoot.querySelectorAll('.product-card'));
  const q = (query || '').toLowerCase();
  let anyVisible = false;

  cards.forEach(card => {
    const name = (card.dataset.name || '').toLowerCase();
    const category = (card.querySelector('.product-category')?.textContent || '').toLowerCase();
    const visible = !q || name.includes(q) || category.includes(q);
    card.style.display = visible ? '' : 'none';
    if (visible) anyVisible = true;
  });

  const noRes = gridRoot.querySelector('.no-results');
  if (noRes) noRes.classList.toggle('show', !anyVisible);
}

// --- CART ---
function addToCart(product, quantity = 1) {
  const existing = cart.find(x => x.id === product.id);
  if (existing) existing.quantity += quantity;
  else cart.push({ id: product.id, name: product.name, price: product.price, quantity });
  updateCartCount();
  if (cartModal.classList.contains('show') && modalTitle.textContent.includes('Your Cart')) renderCartItems();
  showAddedToCartAnimation();
}
function buyNow(product) {
  addToCart(product, 1);
  proceedToCheckout();
}

// ### THIS IS THE NEWLY ADDED FUNCTION ###
function proceedToCheckout() {
    openModal();
    renderCheckoutForm();
}

function changeQuantity(id, delta) {
  const item = cart.find(x => x.id === id);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) cart = cart.filter(x => x.id !== id);
  updateCartCount();
  if (cartModal.classList.contains('show') && (modalTitle.textContent.includes('Your Cart') || modalTitle.textContent.includes('Checkout'))) {
    if (modalTitle.textContent.includes('Your Cart')) renderCartItems(); else renderCheckoutForm();
  }
}
function removeItem(id) {
  cart = cart.filter(x => x.id !== id);
  updateCartCount();
  if (cartModal.classList.contains('show') && modalTitle.textContent.includes('Your Cart')) renderCartItems();
}
function showAddedToCartAnimation() {
  cartButton.style.transform = 'scale(1.2)';
  cartButton.style.background = '#48bb78';
  setTimeout(() => { cartButton.style.transform = 'scale(1)'; cartButton.style.background = ''; }, 250);
}

// --- FAVORITES ---
function toggleFavorite(product, heartEl) {
  if (favorites.has(product.id)) favorites.delete(product.id);
  else favorites.add(product.id);
  updateFavoritesCount();
  heartEl.classList.toggle('favorited', favorites.has(product.id));
  if (cartModal.classList.contains('show') && modalTitle.textContent.includes('Favorites')) renderFavorites();
}

// --- MODAL ---
let lastFocusedElement = null;
function openModal() {
  if (!cartModal.classList.contains('show')) {
    lastFocusedElement = document.activeElement;
    cartModal.classList.add('show');
    document.body.classList.add('no-scroll');
    trapFocus(cartModal);
  }
}
function closeModal() {
  cartModal.classList.remove('show');
  document.body.classList.remove('no-scroll');
  if (lastFocusedElement?.focus) lastFocusedElement.focus();
}
document.getElementById('close-modal').addEventListener('click', closeModal);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cartModal.classList.contains('show')) closeModal(); });
window.addEventListener('click', (e) => { if (e.target === cartModal) closeModal(); });

function trapFocus(container) {
  const focusable = container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  first.focus();
  function handle(e) {
    if (e.key !== 'Tab') return;
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  }
  container.addEventListener('keydown', handle, { once: true });
}

// --- RENDERERS ---
function renderCartItems() {
  modalTitle.innerHTML = `<i class="fas fa-shopping-cart"></i> Your Cart`;
  if (cart.length === 0) {
    modalBody.innerHTML = `<div class="cart-empty"><i class="fas fa-shopping-cart"></i><h3>Your cart is empty</h3><p>Add some products to get started!</p></div>`;
    modalFooter.innerHTML = '';
    return;
  }
  modalBody.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-image"><i class="fas fa-box"></i></div>
      <div class="cart-item-details">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">${formatMoney(item.price)}</div>
      </div>
      <div class="cart-item-controls">
        <div class="quantity-controls">
          <button class="qty-btn" data-action="qty-dec" data-id="${item.id}" aria-label="Decrease quantity">-</button>
          <span class="qty-display">${item.quantity}</span>
          <button class="qty-btn" data-action="qty-inc" data-id="${item.id}" aria-label="Increase quantity">+</button>
        </div>
        <button class="remove-item" data-action="remove" data-id="${item.id}" aria-label="Remove item"><i class="fas fa-trash-alt"></i></button>
      </div>
    </div>
  `).join('');
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  modalFooter.innerHTML = `
    <div class="cart-total"><h3>Total:</h3><span id="cart-total-price">${formatMoney(total)}</span></div>
    <button class="checkout-btn" id="proceed-checkout">Proceed to Checkout</button>
  `;
}
function renderCheckoutForm() {
  modalTitle.innerHTML = `<i class="fas fa-credit-card"></i> Checkout`;
  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const shipping = cart.length ? 5.00 : 0;
  const final = subtotal + shipping;

  modalBody.innerHTML = `
    <div class="checkout-form">
      <div class="form-section">
        <h3><i class="fas fa-truck"></i> Shipping Details</h3>
        <div class="form-group"><label for="name">Full Name</label><input type="text" id="name" class="form-input" placeholder="John Doe" required></div>
        <div class="form-group"><label for="address">Address</label><input type="text" id="address" class="form-input" placeholder="123 Shopping Lane" required></div>
        <div class="form-row">
          <div class="form-group"><label for="city">City</label><input type="text" id="city" class="form-input" placeholder="New York" required></div>
          <div class="form-group"><label for="zip">ZIP Code</label><input type="text" id="zip" class="form-input" placeholder="10001" required></div>
        </div>
      </div>
      <div class="form-section">
        <h3><i class="fas fa-wallet"></i> Payment Details</h3>
        <div class="form-group"><label for="card-number">Card Number</label><input type="text" id="card-number" class="form-input" inputmode="numeric" placeholder="4111 1111 1111 1111" required></div>
        <div class="form-row">
          <div class="form-group"><label for="expiry">Expiry</label><input type="text" id="expiry" class="form-input" placeholder="MM/YY" required></div>
          <div class="form-group"><label for="cvc">CVC</label><input type="text" id="cvc" class="form-input" inputmode="numeric" placeholder="123" required></div>
        </div>
      </div>
    </div>
  `;
  modalFooter.innerHTML = `
    <div class="order-summary">
      <div class="summary-item"><span>Subtotal</span><span>${formatMoney(subtotal)}</span></div>
      <div class="summary-item"><span>Shipping</span><span>${formatMoney(shipping)}</span></div>
      <div class="summary-item summary-total"><span>Total</span><span>${formatMoney(final)}</span></div>
    </div>
    <button class="place-order-btn" id="place-order">Place Order</button>
  `;
}
function renderSuccess() {
  modalTitle.innerHTML = `<i class="fas fa-check-circle"></i> Success!`;
  modalBody.innerHTML = `
    <div class="cart-empty">
      <i class="fas fa-check-circle" style="color:#48bb78;"></i>
      <h3>Thank you for your order!</h3>
      <p>Your items are on their way. A confirmation email has been sent.</p>
    </div>`;
  modalFooter.innerHTML = `<button class="checkout-btn" id="continue-shopping">Continue Shopping</button>`;
}
function renderPreview(card) {
  const { id, name, price } = getProductCardData(card);
  modalTitle.innerHTML = `<i class="fas fa-eye"></i> Quick Preview`;

  const imageClone = card.querySelector('.product-image').cloneNode(true);
  const actions = imageClone.querySelector('.product-actions'); if (actions) actions.remove();
  const ratingClone = card.querySelector('.product-rating')?.cloneNode(true);

  modalBody.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.style.display = 'grid';
  wrapper.style.gridTemplateColumns = '1fr 1fr';
  wrapper.style.gap = '24px';
  wrapper.style.alignItems = 'center';

  const left = document.createElement('div');
  left.style.border = '1px solid #e2e8f0';
  left.style.borderRadius = '16px';
  left.style.overflow = 'hidden';
  left.appendChild(imageClone);

  const right = document.createElement('div');
  const title = document.createElement('h3');
  title.className = 'product-title';
  title.style.marginBottom = '8px';
  title.textContent = name;

  const rating = document.createElement('div');
  rating.className = 'product-rating';
  rating.style.marginBottom = '12px';
  if (ratingClone) rating.appendChild(ratingClone);

  const priceRow = document.createElement('div');
  priceRow.className = 'product-price';
  priceRow.style.marginBottom = '20px';
  const priceEl = document.createElement('span');
  priceEl.className = 'price-current';
  priceEl.textContent = formatMoney(price);
  priceRow.appendChild(priceEl);

  const buttons = document.createElement('div');
  buttons.className = 'product-buttons';
  buttons.innerHTML = `
    <button class="add-to-cart" data-action="add" data-id="${id}"><i class="fas fa-cart-plus"></i> Add to Cart</button>
    <button class="buy-now" data-action="buy" data-id="${id}"><i class="fas fa-bolt"></i> Buy Now</button>
  `;

  right.append(title, rating, priceRow, buttons);
  wrapper.append(left, right);
  modalBody.appendChild(wrapper);
  modalFooter.innerHTML = '';
}
function renderFavorites() {
  modalTitle.innerHTML = `<i class="fas fa-heart"></i> Favorites`;
  const allCards = Array.from(document.querySelectorAll('.product-card'));
  const favCards = allCards.filter(c => favorites.has(c.dataset.id));

  if (!favCards.length) {
    modalBody.innerHTML = `<div class="cart-empty"><i class="fas fa-heart"></i><h3>No favorites yet</h3><p>Tap the heart on a product to add it here.</p></div>`;
    modalFooter.innerHTML = '';
    return;
  }

  modalBody.innerHTML = favCards.map(card => {
    const { id, name, price } = getProductCardData(card);
    return `
      <div class="cart-item">
        <div class="cart-item-image"><i class="fas fa-heart"></i></div>
        <div class="cart-item-details">
          <div class="cart-item-name">${name}</div>
          <div class="cart-item-price">${formatMoney(price)}</div>
        </div>
        <div class="cart-item-controls">
          <button class="add-to-cart" data-action="add" data-id="${id}"><i class="fas fa-cart-plus"></i></button>
          <button class="remove-item" data-action="unfavorite" data-id="${id}" aria-label="Remove from favorites"><i class="fas fa-times"></i></button>
        </div>
      </div>
    `;
  }).join('');
  modalFooter.innerHTML = '';
}

// --- OPENERS ---
cartButton.addEventListener('click', () => { openModal(); renderCartItems(); });
favoritesButton.addEventListener('click', () => { openModal(); renderFavorites(); });

// --- CLICK DELEGATION ---
document.addEventListener('click', (e) => {
  // Add/Buy (cards, preview, favorites)
  const addBtn = e.target.closest('button.add-to-cart,[data-action="add"]');
  const buyBtn = e.target.closest('button.buy-now,[data-action="buy"]');
  const qtyInc = e.target.closest('button[data-action="qty-inc"]');
  const qtyDec = e.target.closest('button[data-action="qty-dec"]');
  const removeBtn = e.target.closest('button[data-action="remove"]');
  const unfavBtn = e.target.closest('button[data-action="unfavorite"]');
  const openCheckoutBtn = e.target.closest('#proceed-checkout');
  const placeOrderBtn = e.target.closest('#place-order');
  const continueShoppingBtn = e.target.closest('#continue-shopping');

  if (addBtn) {
    const id = addBtn.dataset.id || addBtn.closest('.product-card')?.dataset.id;
    const card = document.querySelector(`.product-card[data-id="${id}"]`) || addBtn.closest('.product-card');
    if (card) addToCart(getProductCardData(card), 1);
  }
  if (buyBtn) {
    const id = buyBtn.dataset.id || buyBtn.closest('.product-card')?.dataset.id;
    const card = document.querySelector(`.product-card[data-id="${id}"]`) || buyBtn.closest('.product-card');
    if (card) buyNow(getProductCardData(card));
  }
  if (qtyInc) changeQuantity(qtyInc.dataset.id, +1);
  if (qtyDec) changeQuantity(qtyDec.dataset.id, -1);
  if (removeBtn) removeItem(removeBtn.dataset.id);
  if (unfavBtn) {
    favorites.delete(unfavBtn.dataset.id);
    updateFavoritesCount();
    applyFavoritedHearts();
    renderFavorites();
  }
  if (openCheckoutBtn) { isCheckingOut = true; renderCheckoutForm(); }
  if (placeOrderBtn) {
    if (!validateCheckout()) return;
    cart = [];
    updateCartCount();
    renderSuccess();
  }
  if (continueShoppingBtn) closeModal();

  // Action icons (heart/eye)
  const actionIcon = e.target.closest('.action-icon');
  if (actionIcon) {
    const card = actionIcon.closest('.product-card');
    if (card) {
      const iconEl = actionIcon.querySelector('i');
      const product = getProductCardData(card);
      if (iconEl?.classList.contains('fa-heart')) {
        toggleFavorite(product, iconEl);
        iconEl.style.transform = 'scale(1.2)';
        setTimeout(() => iconEl.style.transform = 'scale(1)', 150);
      } else if (iconEl?.classList.contains('fa-eye')) {
        openModal();
        renderPreview(card);
      }
    }
  }

  // Top-level nav link category switch (e.g., New Arrivals link)
  const topCat = e.target.closest('.nav-link[data-target-category], .deals-cta[data-target-category]');
  if (topCat) {
    e.preventDefault();
    setActiveCategory(topCat.dataset.targetCategory);
  }

  // Mega menu / dropdown category switching
  const link = e.target.closest('.mega-menu a, .dropdown a');
  if (link) {
    const explicit = link.dataset.targetCategory;
    const inferred = resolveCategoryFromText(link.textContent);
    const category = explicit || inferred;
    if (category) {
      e.preventDefault();
      setActiveCategory(category);
    }
  }
});

// Keyboard for action icons
document.addEventListener('keydown', (e) => {
  if (!['Enter', ' '].includes(e.key)) return;
  const target = e.target.closest('.action-icon[tabindex="0"]');
  if (!target) return;
  e.preventDefault();
  target.click();
});

// --- CHECKOUT VALIDATION ---
function validateCheckout() {
  const ids = ['name', 'address', 'city', 'zip', 'card-number', 'expiry', 'cvc'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el || !el.value.trim()) {
      el?.focus();
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.classList.add('invalid');
      setTimeout(() => el?.classList.remove('invalid'), 1000);
      return false;
    }
  }
  return true;
}

// --- MOBILE MENU ---
mobileMenuBtn.addEventListener('click', () => {
  const isOpen = navMenu.classList.toggle('open');
  mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
});

// --- INIT ---
updateCartCount();
updateFavoritesCount();
applyFavoritedHearts();
applySearchFilter('');