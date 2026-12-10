/* ===============================
   Хранилище (localStorage с защитой от ошибок)
   =============================== */
const STORAGE_THEME = 'shop-theme';
const STORAGE_FAVORITES = 'shop-favorites';

function readStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch (error) {
        return null;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        // Хранилище недоступно — просто работаем без сохранения.
    }
}

/* ===============================
   1. Смена темы (светлая / тёмная)
   =============================== */
const themeToggle = document.getElementById('theme-toggle');

function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeToggle) {
        // На кнопке показываем действие, которое произойдёт по клику.
        themeToggle.textContent = theme === 'dark' ? '☀️ Светлая' : '🌙 Тёмная';
        themeToggle.setAttribute(
            'aria-label',
            theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
        );
    }
}

// Синхронизируем кнопку с темой, выставленной в <head>.
applyTheme(getCurrentTheme());

if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme);
        writeStorage(STORAGE_THEME, nextTheme);
    });
}

/* ===============================
   2. Кнопка «Наверх»
   =============================== */
const backToTopButton = document.getElementById('back-to-top');

if (backToTopButton) {
    // Показываем кнопку, когда страница прокручена больше чем на 300px.
    const toggleBackToTop = () => {
        backToTopButton.classList.toggle('back-to-top--visible', window.scrollY > 300);
    };

    window.addEventListener('scroll', toggleBackToTop, { passive: true });
    toggleBackToTop();

    backToTopButton.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

/* ===============================
   3. Избранное
   =============================== */
function getFavorites() {
    try {
        const parsed = JSON.parse(readStorage(STORAGE_FAVORITES));
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return [];
    }
}

function saveFavorites(favorites) {
    writeStorage(STORAGE_FAVORITES, JSON.stringify(favorites));
}

// Обновляем вид всех кнопок-сердечек и счётчик в шапке.
function renderFavorites() {
    const favorites = getFavorites();

    document.querySelectorAll('.product-card__favorite').forEach((button) => {
        const isFavorite = favorites.includes(button.dataset.id);
        button.setAttribute('aria-pressed', String(isFavorite));
        button.setAttribute(
            'aria-label',
            isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'
        );
        button.textContent = isFavorite ? '♥' : '♡';
    });

    document.querySelectorAll('[data-favorites-count]').forEach((counter) => {
        counter.textContent = favorites.length;
    });
}

// Один обработчик на весь документ (делегирование событий).
document.addEventListener('click', (event) => {
    const button = event.target.closest('.product-card__favorite');
    if (!button) {
        return;
    }

    const id = button.dataset.id;
    const favorites = getFavorites();
    const index = favorites.indexOf(id);

    if (index === -1) {
        favorites.push(id);
    } else {
        favorites.splice(index, 1);
    }

    saveFavorites(favorites);
    renderFavorites();
    // Если включён фильтр «Только избранное» — пересчитываем список.
    applyFilters();
});

/* ===============================
   4. Фильтры каталога
   =============================== */
const filtersForm = document.querySelector('.filters-form');
const catalogCards = Array.from(document.querySelectorAll('.catalog-products .product-card'));
const catalogCount = document.getElementById('catalog-count');
const catalogEmpty = document.getElementById('catalog-empty');

function pluralizeProducts(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) {
        return 'товар';
    }
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return 'товара';
    }
    return 'товаров';
}

function applyFilters() {
    if (!filtersForm) {
        return;
    }

    // Выбранные категории (кроме «Все товары»).
    const selectedCategories = Array.from(
        filtersForm.querySelectorAll('input[name="category"]:checked')
    )
        .map((input) => input.value)
        .filter((value) => value !== 'all');

    // Цена: пустое поле означает «без ограничения».
    const priceFrom = parseFloat(filtersForm.elements['price-from'].value);
    const priceTo = parseFloat(filtersForm.elements['price-to'].value);

    const onlyFavorites = filtersForm.elements['favorites'].checked;
    const favorites = getFavorites();

    let visibleCount = 0;

    catalogCards.forEach((card) => {
        const categories = card.dataset.category.split(' ');
        const price = Number(card.dataset.price);

        const matchCategory =
            selectedCategories.length === 0 ||
            categories.some((category) => selectedCategories.includes(category));
        const matchPriceFrom = Number.isNaN(priceFrom) || price >= priceFrom;
        const matchPriceTo = Number.isNaN(priceTo) || price <= priceTo;
        const matchFavorite = !onlyFavorites || favorites.includes(card.dataset.id);

        const isVisible = matchCategory && matchPriceFrom && matchPriceTo && matchFavorite;
        card.hidden = !isVisible;

        if (isVisible) {
            visibleCount += 1;
        }
    });

    if (catalogCount) {
        catalogCount.textContent = 'Найдено: ' + visibleCount + ' ' + pluralizeProducts(visibleCount);
    }
    if (catalogEmpty) {
        catalogEmpty.hidden = visibleCount !== 0;
    }
}

if (filtersForm) {
    const allCheckbox = filtersForm.querySelector('input[name="category"][value="all"]');
    const categoryCheckboxes = Array.from(
        filtersForm.querySelectorAll('input[name="category"]:not([value="all"])')
    );

    // «Все товары» взаимоисключает остальные категории.
    filtersForm.querySelectorAll('input[name="category"]').forEach((checkbox) => {
        checkbox.addEventListener('change', () => {
            if (checkbox === allCheckbox && checkbox.checked) {
                categoryCheckboxes.forEach((item) => {
                    item.checked = false;
                });
            } else if (checkbox !== allCheckbox && checkbox.checked) {
                allCheckbox.checked = false;
            }

            // Если ничего не выбрано — возвращаем «Все товары».
            if (!categoryCheckboxes.some((item) => item.checked)) {
                allCheckbox.checked = true;
            }
        });
    });

    filtersForm.addEventListener('submit', (event) => {
        event.preventDefault();
        applyFilters();
    });

    // После сброса формы показываем все товары.
    filtersForm.addEventListener('reset', () => {
        setTimeout(applyFilters, 0);
    });

    // Ссылка «Избранное» из шапки открывает каталог с включённым фильтром.
    if (new URLSearchParams(window.location.search).get('favorites') === '1') {
        filtersForm.elements['favorites'].checked = true;
    }

    applyFilters();
}

renderFavorites();

/* ===============================
   5. Модальное окно заявки
   =============================== */
const orderDialog = document.getElementById('order-dialog');
const orderButtons = document.querySelectorAll('[data-product]');
const closeDialogButton = document.getElementById('close-order-dialog');
const selectedProductInput = document.getElementById('selected-product');
const selectedProductName = document.getElementById('order-product-name');
const selectedProductLine = document.getElementById('order-product-line');
const orderForm = document.getElementById('order-form');
const successMessage = document.getElementById('success-message');

let successTimer;

function showSuccessMessage() {
    if (!successMessage) {
        return;
    }
    successMessage.hidden = false;
    clearTimeout(successTimer);
    // Уведомление исчезает само через 6 секунд.
    successTimer = setTimeout(() => {
        successMessage.hidden = true;
    }, 6000);
}

if (orderDialog) {
    orderButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const productName = button.dataset.product;

            // Запоминаем выбранный товар в скрытом поле и показываем его в окне.
            if (selectedProductInput) {
                selectedProductInput.value = productName;
            }
            if (selectedProductName) {
                selectedProductName.textContent = productName;
            }
            if (selectedProductLine) {
                selectedProductLine.hidden = !productName;
            }
            orderDialog.showModal();
        });
    });

    if (closeDialogButton) {
        closeDialogButton.addEventListener('click', () => {
            orderDialog.close();
        });
    }

    // Клик по затемнённому фону тоже закрывает окно.
    orderDialog.addEventListener('click', (event) => {
        if (event.target === orderDialog) {
            orderDialog.close();
        }
    });
}

if (orderForm) {
    orderForm.addEventListener('submit', (event) => {
        // Backend пока не подключён, поэтому отменяем стандартную отправку.
        event.preventDefault();

        // Сбрасываем предыдущие признаки ошибок.
        const formElements = Array.from(orderForm.elements);
        formElements.forEach((element) => {
            if (element.willValidate) {
                element.removeAttribute('aria-invalid');
            }
        });

        // Проверяем встроенные HTML-ограничения формы.
        if (!orderForm.checkValidity()) {
            formElements.forEach((element) => {
                if (element.willValidate && !element.checkValidity()) {
                    element.setAttribute('aria-invalid', 'true');
                }
            });

            orderForm.reportValidity();
            return;
        }

        orderForm.reset();
        orderDialog.close();
        showSuccessMessage();
    });
}
