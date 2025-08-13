/**
 * CrazyGift Main Application Controller v2.1
 * ИСПРАВЛЕНА БЕСКОНЕЧНАЯ РЕКУРСИЯ И ПРОБЛЕМЫ СОВМЕСТИМОСТИ
 */

// ========================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ========================================

const APP_CONFIG = {
    ANIMATION_DELAYS: {
        CASE_CARD: 100,
        IMAGE_PROCESS: 100
    },
    UI_SELECTORS: {
        BALANCE: '#balance',
        CASES_GRID: '.cases-grid',
        CASE_CARDS: '.case-card',
        LOADING_MODAL: '#loadingModal',
        NAVIGATION: '.bottom-nav'
    },
    STORAGE_KEYS: {
        DEMO_BALANCE: 'crazygift_demo_balance',
        USER_PREFERENCES: 'crazygift_preferences'
    }
};

// ========================================
// СОСТОЯНИЕ ПРИЛОЖЕНИЯ
// ========================================

class AppState {
    constructor() {
        this.isInitialized = false;
        this.user = null;
        this.cases = [];
        this.balance = 1000;
        this.apiMode = false;
    }

    updateUser(user) {
        this.user = user;
        this.balance = user?.balance_stars || this.balance;
    }

    updateCases(cases) {
        this.cases = cases;
    }

    setApiMode(enabled) {
        this.apiMode = enabled;
    }
}

const appState = new AppState();

// ========================================
// ИСПРАВЛЕННАЯ ФУНКЦИЯ УВЕДОМЛЕНИЙ
// ========================================

/**
 * ИСПРАВЛЕННАЯ функция показа уведомлений (без рекурсии)
 */
function showNotificationFixed(message, type = 'info') {
    // Проверяем наличие глобальной функции уведомлений
    if (typeof window.showNotification === 'function' && window.showNotification !== showNotificationFixed) {
        try {
            window.showNotification(message, type);
            return;
        } catch (error) {
            console.warn('Ошибка глобальной функции уведомлений:', error);
        }
    }
    
    // Fallback - простое логирование
    console.log(`${type.toUpperCase()}: ${message}`);
    
    // Можно добавить простой toast
    try {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
            color: white;
            padding: 12px 16px;
            border-radius: 8px;
            z-index: 10000;
            font-size: 14px;
            max-width: 300px;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 3000);
        
    } catch (toastError) {
        // Если и toast не работает, просто логируем
        console.log('Toast fallback failed:', toastError);
    }
}

// Заменяем глобальную функцию на исправленную
window.showNotification = showNotificationFixed;

// ========================================
// ОСНОВНЫЕ ФУНКЦИИ ПРИЛОЖЕНИЯ
// ========================================

/**
 * Главная функция инициализации приложения
 */
async function initializeApp() {
    console.log('🚀 Инициализация CrazyGift...');
    
    try {
        // 1. Проверяем доступность API
        const apiAvailable = await checkApiAvailability();
        appState.setApiMode(apiAvailable);
        
        if (apiAvailable) {
            console.log('✅ API режим активен');
            await initializeWithAPI();
        } else {
            console.log('⚠️ Демо режим активен');
            initializeDemoMode();
        }
        
        // 2. Инициализируем UI
        await initializeUI();
        
        // 3. Настраиваем Telegram WebApp
        initializeTelegramApp();
        
        // 4. Завершаем инициализацию
        appState.isInitialized = true;
        console.log('✅ Приложение готово к работе');
        
    } catch (error) {
        console.error('❌ Ошибка инициализации:', error);
        // Fallback в демо режим
        try {
            initializeDemoMode();
            await initializeUI();
            showNotificationFixed('Демо режим активен', 'info');
        } catch (fallbackError) {
            console.error('Критическая ошибка fallback:', fallbackError);
        }
    }
}

/**
 * Проверка доступности API
 */
async function checkApiAvailability() {
    if (!window.api) {
        console.warn('API клиент не загружен');
        return false;
    }
    
    try {
        return await window.api.checkHealth();
    } catch (error) {
        console.warn('Ошибка проверки API:', error);
        return false;
    }
}

/**
 * Инициализация в API режиме
 */
async function initializeWithAPI() {
    try {
        // Авторизуем пользователя
        const user = await api.authenticate();
        appState.updateUser(user);
        
        // Загружаем кейсы
        const cases = await api.getCases();
        appState.updateCases(cases);
        
        console.log(`✅ API инициализация завершена. Пользователь: ${user.username}, Кейсы: ${cases.length}`);
        
    } catch (error) {
        console.warn('⚠️ Ошибка API инициализации:', error);
        throw error;
    }
}

/**
 * Инициализация демо режима
 */
function initializeDemoMode() {
    // Создаем демо пользователя
    appState.updateUser({
        id: 1,
        username: 'demo_user',
        first_name: 'Demo',
        last_name: 'User',
        balance_stars: getDemoBalance(),
        balance_ton: '0.000000000'
    });
    
    // Загружаем демо кейсы
    appState.updateCases(getDemoCases());
    
    console.log('✅ Демо режим инициализирован');
}

// ========================================
// UI ИНИЦИАЛИЗАЦИЯ И ОБНОВЛЕНИЕ
// ========================================

/**
 * Инициализация пользовательского интерфейса
 */
async function initializeUI() {
    try {
        // Обновляем баланс
        updateBalanceDisplay();
        
        // Рендерим кейсы (только на главной странице)
        if (isMainPage()) {
            await renderCasesGrid();
        }
        
        // Настраиваем обработчики событий
        setupEventListeners();
        
        // Обрабатываем изображения кейсов (без await для async)
        processImageColors().catch(error => {
            console.warn('Ошибка обработки изображений:', error);
        });
        
        // Показываем индикатор режима
        showModeIndicator();
        
    } catch (error) {
        console.error('Ошибка инициализации UI:', error);
    }
}

/**
 * Обновление отображения баланса
 */
function updateBalanceDisplay() {
    const balanceElement = document.querySelector(APP_CONFIG.UI_SELECTORS.BALANCE);
    if (balanceElement) {
        balanceElement.textContent = appState.balance.toLocaleString();
        
        // Анимация обновления
        balanceElement.style.transform = 'scale(1.1)';
        setTimeout(() => {
            balanceElement.style.transform = 'scale(1)';
        }, 200);
    }
}

/**
 * Рендеринг сетки кейсов
 */
async function renderCasesGrid() {
    const casesGrid = document.querySelector(APP_CONFIG.UI_SELECTORS.CASES_GRID);
    if (!casesGrid || appState.cases.length === 0) return;
    
    console.log(`🎨 Рендерим ${appState.cases.length} кейсов`);
    
    // Очищаем контейнер
    casesGrid.innerHTML = '';
    
    // Создаем карточки кейсов
    appState.cases.forEach((caseItem, index) => {
        const caseCard = createCaseCard(caseItem, index);
        casesGrid.appendChild(caseCard);
    });
}

/**
 * Создание карточки кейса
 */
function createCaseCard(caseItem, index) {
    const card = document.createElement('div');
    card.className = 'case-card';
    card.style.animationDelay = `${index * APP_CONFIG.ANIMATION_DELAYS.CASE_CARD}ms`;
    card.dataset.caseId = caseItem.id;
    
    card.innerHTML = `
        <div class="case-image">
            <img src="${caseItem.image_url || 'assets/cases/case_mock.png'}" 
                 alt="${caseItem.name}"
                 onerror="this.src='assets/cases/case_mock.png'">
        </div>
        <div class="case-info">
            <h3 class="case-title">${caseItem.name}</h3>
            <div class="case-price">
                <span class="stars-icon">⭐</span>
                <span class="price-amount">${caseItem.price_stars}</span>
            </div>
        </div>
    `;
    
    // Добавляем обработчик клика
    card.addEventListener('click', () => handleCaseClick(caseItem.id));
    
    return card;
}

/**
 * Обработка клика по кейсу
 */
async function handleCaseClick(caseId) {
    if (!appState.user) {
        showNotificationFixed('Необходима авторизация', 'error');
        return;
    }
    
    try {
        showLoadingModalSafe('Открываем кейс...');
        
        let result;
        if (appState.apiMode) {
            result = await api.openCase(caseId, appState.user.id);
            // Обновляем баланс после открытия
            await updateBalance();
        } else {
            result = openDemoCase(caseId);
            updateDemoBalance(result.cost);
        }
        
        hideLoadingModalSafe();
        showPrizeModalSafe(result.item);
        
    } catch (error) {
        hideLoadingModalSafe();
        handleCaseOpenError(error);
    }
}

// ========================================
// ОБНОВЛЕНИЕ ДАННЫХ
// ========================================

/**
 * Обновление баланса пользователя
 */
async function updateBalance() {
    try {
        if (appState.apiMode && appState.user) {
            const balance = await api.getUserBalance(appState.user.id);
            appState.balance = balance.balance_stars;
        } else {
            appState.balance = getDemoBalance();
        }
        
        updateBalanceDisplay();
        
    } catch (error) {
        console.warn('Ошибка обновления баланса:', error);
        // В случае ошибки API, используем локальный баланс
        appState.balance = getDemoBalance();
        updateBalanceDisplay();
    }
}

/**
 * Глобальная функция обновления баланса (для совместимости)
 */
window.updateBalance = updateBalance;

// ========================================
// БЕЗОПАСНЫЕ ФУНКЦИИ МОДАЛЬНЫХ ОКОН
// ========================================

/**
 * Безопасный показ loading модального окна
 */
function showLoadingModalSafe(message = 'Загрузка...') {
    try {
        if (typeof window.showLoadingModal === 'function') {
            window.showLoadingModal(message);
        } else {
            console.log(`🔄 ${message}`);
        }
    } catch (error) {
        console.warn('Ошибка показа loading модала:', error);
    }
}

/**
 * Безопасное скрытие loading модального окна
 */
function hideLoadingModalSafe() {
    try {
        if (typeof window.hideLoadingModal === 'function') {
            window.hideLoadingModal();
        }
    } catch (error) {
        console.warn('Ошибка скрытия loading модала:', error);
    }
}

/**
 * Безопасный показ модального окна с призом
 */
function showPrizeModalSafe(item) {
    try {
        if (typeof window.showPrizeModal === 'function') {
            window.showPrizeModal(item);
        } else {
            showNotificationFixed(`Выпал предмет: ${item.name}`, 'success');
        }
    } catch (error) {
        console.warn('Ошибка показа prize модала:', error);
        showNotificationFixed(`Выпал предмет: ${item?.name || 'Неизвестный'}`, 'success');
    }
}

// ========================================
// ОБРАБОТКА ИЗОБРАЖЕНИЙ
// ========================================

/**
 * Обработка цветов изображений кейсов
 */
async function processImageColors() {
    try {
        const images = document.querySelectorAll('.case-image img');
        
        for (const [index, img] of images.entries()) {
            // Задержка для плавности
            setTimeout(async () => {
                try {
                    await processImageColor(img);
                } catch (error) {
                    console.debug('Ошибка обработки изображения:', error);
                }
            }, index * APP_CONFIG.ANIMATION_DELAYS.IMAGE_PROCESS);
        }
    } catch (error) {
        console.warn('Ошибка процесса обработки изображений:', error);
    }
}

/**
 * Извлечение доминантного цвета изображения
 */
async function processImageColor(img) {
    if (!img.complete || !img.naturalWidth) {
        return new Promise((resolve) => {
            img.onload = () => {
                processImageColor(img).then(resolve).catch(resolve);
            };
        });
    }
    
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        
        canvas.width = 50;
        canvas.height = 50;
        
        ctx.drawImage(img, 0, 0, 50, 50);
        const imageData = ctx.getImageData(0, 0, 50, 50);
        
        const dominantColor = extractDominantColor(imageData);
        applyColorToCard(img.closest('.case-card'), dominantColor);
        
    } catch (error) {
        // Игнорируем ошибки CORS для внешних изображений
        console.debug('Не удалось извлечь цвет изображения:', error.message);
    }
}

/**
 * Извлечение доминантного цвета из ImageData
 */
function extractDominantColor(imageData) {
    const data = imageData.data;
    const colorCounts = {};
    
    // Подсчитываем цвета с шагом для производительности
    for (let i = 0; i < data.length; i += 16) { // каждый 4-й пиксель
        const r = Math.round(data[i] / 32) * 32;
        const g = Math.round(data[i + 1] / 32) * 32;
        const b = Math.round(data[i + 2] / 32) * 32;
        
        const color = `${r},${g},${b}`;
        colorCounts[color] = (colorCounts[color] || 0) + 1;
    }
    
    // Находим самый частый цвет
    const dominantColor = Object.keys(colorCounts).reduce((a, b) => 
        colorCounts[a] > colorCounts[b] ? a : b
    );
    
    return dominantColor;
}

/**
 * Применение цвета к карточке
 */
function applyColorToCard(card, color) {
    if (!card) return;
    
    const [r, g, b] = color.split(',').map(Number);
    
    // Проверяем яркость
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    
    if (brightness > 40 && brightness < 200) {
        card.style.setProperty('--dynamic-bg', `rgba(${r}, ${g}, ${b}, 0.1)`);
        card.style.setProperty('--dynamic-border', `rgba(${r}, ${g}, ${b}, 0.3)`);
    }
}

// ========================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// ========================================

/**
 * Настройка обработчиков событий
 */
function setupEventListeners() {
    try {
        // Обработчик навигации
        setupNavigationHandlers();
        
        // Обработчики модальных окон
        setupModalHandlers();
        
        // Обработчик pull-to-refresh
        setupPullToRefresh();
        
        // Периодическое обновление баланса
        startPeriodicUpdates();
        
    } catch (error) {
        console.warn('Ошибка настройки обработчиков событий:', error);
    }
}

/**
 * Обработчики навигации
 */
function setupNavigationHandlers() {
    try {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const href = item.getAttribute('href');
                if (href && href !== '#') {
                    navigateToPage(href);
                }
            });
        });
    } catch (error) {
        console.warn('Ошибка настройки навигации:', error);
    }
}

/**
 * Обработчики модальных окон
 */
function setupModalHandlers() {
    try {
        // Закрытие модальных окон по клику на оверлей
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                closeAllModals();
            }
        });
        
        // Закрытие по Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeAllModals();
            }
        });
    } catch (error) {
        console.warn('Ошибка настройки обработчиков модалов:', error);
    }
}

/**
 * Pull-to-refresh функциональность
 */
function setupPullToRefresh() {
    try {
        let startY = 0;
        let isPulling = false;
        
        document.addEventListener('touchstart', (e) => {
            if (window.scrollY === 0) {
                startY = e.touches[0].clientY;
                isPulling = false;
            }
        });
        
        document.addEventListener('touchmove', (e) => {
            if (window.scrollY === 0) {
                const currentY = e.touches[0].clientY;
                const diff = currentY - startY;
                
                if (diff > 100 && !isPulling) {
                    isPulling = true;
                    e.preventDefault();
                }
            }
        });
        
        document.addEventListener('touchend', async () => {
            if (isPulling) {
                isPulling = false;
                await refreshData();
            }
        });
    } catch (error) {
        console.warn('Ошибка настройки pull-to-refresh:', error);
    }
}

/**
 * Периодические обновления
 */
function startPeriodicUpdates() {
    try {
        // Обновляем баланс каждые 30 секунд в API режиме
        if (appState.apiMode) {
            setInterval(() => {
                updateBalance().catch(error => {
                    console.warn('Ошибка периодического обновления баланса:', error);
                });
            }, 30000);
        }
    } catch (error) {
        console.warn('Ошибка настройки периодических обновлений:', error);
    }
}

// ========================================
// СЛУЖЕБНЫЕ ФУНКЦИИ
// ========================================

/**
 * Проверка, находимся ли мы на главной странице
 */
function isMainPage() {
    const path = window.location.pathname;
    return path === '/' || path.includes('index.html') || path === '';
}

/**
 * Показ индикатора режима работы
 */
function showModeIndicator() {
    const message = appState.apiMode ? 
        'Подключено к серверу' : 
        'Демо режим: данные не сохраняются';
    
    const type = appState.apiMode ? 'success' : 'info';
    
    showNotificationFixed(message, type);
}

/**
 * Обновление данных (pull-to-refresh)
 */
async function refreshData() {
    console.log('🔄 Обновление данных...');
    
    try {
        if (appState.apiMode) {
            const cases = await api.getCases();
            appState.updateCases(cases);
            await renderCasesGrid();
        }
        
        await updateBalance();
        showNotificationFixed('Данные обновлены', 'success');
        
    } catch (error) {
        console.warn('Ошибка обновления данных:', error);
        showNotificationFixed('Ошибка обновления', 'error');
    }
}

/**
 * Навигация между страницами
 */
function navigateToPage(href) {
    try {
        window.location.href = href;
    } catch (error) {
        console.warn('Ошибка навигации:', error);
    }
}

/**
 * Обработка ошибок открытия кейса
 */
function handleCaseOpenError(error) {
    let message = 'Ошибка открытия кейса';
    
    if (error.message.includes('insufficient funds')) {
        message = 'Недостаточно средств';
    } else if (error.message.includes('not found')) {
        message = 'Кейс не найден';
    }
    
    showNotificationFixed(message, 'error');
}

/**
 * Закрытие всех модальных окон
 */
function closeAllModals() {
    try {
        document.querySelectorAll('.modal.show').forEach(modal => {
            modal.classList.remove('show');
        });
    } catch (error) {
        console.warn('Ошибка закрытия модалов:', error);
    }
}

// ========================================
// ДЕМО РЕЖИМ
// ========================================

/**
 * Получение демо баланса
 */
function getDemoBalance() {
    try {
        const saved = localStorage.getItem(APP_CONFIG.STORAGE_KEYS.DEMO_BALANCE);
        return saved ? parseInt(saved) : 1000;
    } catch (error) {
        return 1000;
    }
}

/**
 * Обновление демо баланса
 */
function updateDemoBalance(cost) {
    try {
        appState.balance = Math.max(0, appState.balance - cost);
        localStorage.setItem(APP_CONFIG.STORAGE_KEYS.DEMO_BALANCE, appState.balance.toString());
        updateBalanceDisplay();
    } catch (error) {
        console.warn('Ошибка обновления демо баланса:', error);
    }
}

/**
 * Получение демо кейсов
 */
function getDemoCases() {
    return [
        {
            id: 1,
            name: 'Стартовый кейс',
            price_stars: 100,
            image_url: 'assets/cases/case_mock.png'
        },
        {
            id: 2,
            name: 'Золотой кейс',
            price_stars: 500,
            image_url: 'assets/cases/case_mock.png'
        },
        {
            id: 3,
            name: 'Премиум кейс',
            price_stars: 1000,
            image_url: 'assets/cases/case_mock.png'
        }
    ];
}

/**
 * Открытие демо кейса
 */
function openDemoCase(caseId) {
    const demoItems = [
        { name: 'Бронзовая монета', rarity: 'common', stars: 20 },
        { name: 'Серебряная монета', rarity: 'rare', stars: 100 },
        { name: 'Золотая монета', rarity: 'epic', stars: 500 }
    ];
    
    const randomItem = demoItems[Math.floor(Math.random() * demoItems.length)];
    const caseCost = appState.cases.find(c => c.id === caseId)?.price_stars || 100;
    
    return {
        item: randomItem,
        cost: caseCost
    };
}

// ========================================
// TELEGRAM WEBAPP ИНТЕГРАЦИЯ
// ========================================

/**
 * Инициализация Telegram WebApp
 */
function initializeTelegramApp() {
    try {
        if (!window.Telegram?.WebApp) return;
        
        const tg = window.Telegram.WebApp;
        
        // Настройка внешнего вида
        tg.setHeaderColor('#1a1a1a');
        tg.setBottomBarColor('#ffffff');
        
        // Разворачиваем приложение
        tg.expand();
        
        // Настраиваем кнопки (если поддерживаются)
        if (tg.BackButton && tg.BackButton.isSupported) {
            // Показываем кнопку назад только на внутренних страницах
            if (!isMainPage()) {
                tg.BackButton.show();
                tg.BackButton.onClick(() => window.history.back());
            }
        }
        
        // Готовность приложения
        tg.ready();
        
        console.log('✅ Telegram WebApp инициализирован');
        
    } catch (error) {
        console.warn('⚠️ Ошибка инициализации Telegram WebApp:', error);
    }
}

// ========================================
// ИНИЦИАЛИЗАЦИЯ
// ========================================

// Предотвращаем множественную инициализацию
if (!window.crazygiftInitialized) {
    window.crazygiftInitialized = true;
    
    // Запускаем инициализацию при загрузке DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeApp);
    } else {
        // DOM уже загружен
        setTimeout(initializeApp, 100);
    }
}

// Экспорт для отладки
window.appDebug = {
    state: appState,
    config: APP_CONFIG,
    refreshData,
    updateBalance,
    processImageColors,
    showNotificationFixed
};

console.log('✅ CrazyGift Main Controller v2.1 (ИСПРАВЛЕН) загружен');
console.log('🔧 Используйте window.appDebug для отладки');