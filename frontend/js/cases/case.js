/**
 * Case Page Manager - Production Version (API Only)
 * frontend/js/cases/case.js
 * Менеджер страницы кейса только с API интеграцией
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const ROULETTE_CONFIG = {
    TOTAL_SLOTS: 50,
    ANIMATION_DURATION: 4000,
    SPIN_DISTANCE: 2000,
    SLOT_WIDTH: 120
};

const RARITY_WEIGHTS = {
    common: 50,
    rare: 25,
    epic: 15,
    legendary: 8,
    mythic: 2
};

const UI_SELECTORS = {
    CASE_TITLE: '#caseTitle',
    CASE_PRICE: '.case-price, .price-amount',
    ROULETTE_LINE: '#rouletteLine',
    ROULETTE_CONTAINER: '.roulette-container',
    OPEN_BUTTON: '.open-case-btn',
    BALANCE: '#balance',
    LOADING_OVERLAY: '.loading-overlay'
};

const ANIMATION_CLASSES = {
    SPINNING: 'spinning',
    WINNER: 'winner',
    HIGHLIGHT: 'highlight'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС МЕНЕДЖЕРА СТРАНИЦЫ КЕЙСА
// ===================================================================

class CasePageManager {
    constructor() {
        this.caseId = null;
        this.caseData = null;
        this.isOpening = false;
        this.rouletteItems = [];
        this.winnerIndex = null;
        
        this.init();
    }

    /**
     * Инициализация страницы кейса
     */
    async init() {
        console.log('🎁 Инициализация страницы кейса...');
        
        try {
            // Получаем ID кейса из URL
            this.caseId = this.getCaseIdFromUrl();
            
            if (!this.caseId) {
                throw new Error('ID кейса не найден в URL');
            }
            
            // Ждем готовности API клиента
            await this.waitForAPIClient();
            
            // Загружаем данные кейса
            await this.loadCaseData();
            
            // Настраиваем UI
            this.setupUI();
            
            // Настраиваем обработчики событий
            this.setupEventListeners();
            
            console.log('✅ Страница кейса инициализирована');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации страницы кейса:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Получение ID кейса из URL
     */
    getCaseIdFromUrl() {
        const urlParams = new URLSearchParams(window.location.search);
        const id = urlParams.get('id');
        
        if (!id) {
            console.error('❌ ID кейса не найден в URL');
            return null;
        }
        
        return parseInt(id, 10);
    }

    /**
     * Ожидание готовности API клиента
     */
    async waitForAPIClient() {
        let attempts = 0;
        const maxAttempts = 20;
        
        while (!window.apiClient && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
        
        if (!window.apiClient) {
            throw new Error('API клиент недоступен');
        }
        
        // Проверяем доступность API
        const isAvailable = await window.apiClient.checkAvailability();
        if (!isAvailable) {
            throw new Error('API сервер недоступен');
        }
    }

    /**
     * Загрузка данных кейса из API
     */
    async loadCaseData() {
        try {
            console.log(`📦 Загрузка данных кейса ${this.caseId}...`);
            
            this.caseData = await window.apiClient.getCase(this.caseId);
            
            if (!this.caseData) {
                throw new Error('Кейс не найден');
            }
            
            console.log('✅ Данные кейса загружены:', this.caseData.name);
            
            // Обновляем UI с данными кейса
            this.updateCaseUI();
            
            // Генерируем рулетку
            this.generateRoulette();
            
        } catch (error) {
            console.error('❌ Ошибка загрузки данных кейса:', error);
            throw error;
        }
    }

    /**
     * Обновление UI с данными кейса
     */
    updateCaseUI() {
        // Обновляем название кейса
        const titleElement = document.querySelector(UI_SELECTORS.CASE_TITLE);
        if (titleElement) {
            titleElement.textContent = this.caseData.name;
        }
        
        // Обновляем цену кейса
        const priceElements = document.querySelectorAll(UI_SELECTORS.CASE_PRICE);
        priceElements.forEach(element => {
            element.textContent = this.caseData.price_stars.toLocaleString();
        });
        
        // Обновляем описание (если есть)
        const descriptionElement = document.querySelector('.case-description');
        if (descriptionElement && this.caseData.description) {
            descriptionElement.textContent = this.caseData.description;
        }
        
        // Обновляем заголовок страницы
        document.title = `${this.caseData.name} - CrazyGift`;
    }

    /**
     * Генерация рулетки с реальными предметами
     */
    generateRoulette() {
        const rouletteLine = document.querySelector(UI_SELECTORS.ROULETTE_LINE);
        if (!rouletteLine) {
            console.warn('⚠️ Контейнер рулетки не найден');
            return;
        }
        
        // Очищаем существующие элементы
        rouletteLine.innerHTML = '';
        this.rouletteItems = [];
        
        if (!this.caseData.items || this.caseData.items.length === 0) {
            console.warn('⚠️ Предметы в кейсе отсутствуют');
            return;
        }
        
        // Создаем расширенный массив для рулетки
        for (let i = 0; i < ROULETTE_CONFIG.TOTAL_SLOTS; i++) {
            const selectedItem = this.selectItemByRarity(this.caseData.items);
            this.rouletteItems.push(selectedItem);
        }
        
        // Рендерим слоты рулетки
        this.renderRouletteSlots(rouletteLine);
        
        console.log(`🎰 Рулетка сгенерирована: ${ROULETTE_CONFIG.TOTAL_SLOTS} слотов`);
    }

    /**
     * Выбор предмета на основе редкости
     */
    selectItemByRarity(items) {
        // Создаем взвешенный массив предметов
        const weightedItems = [];
        
        items.forEach(item => {
            const weight = RARITY_WEIGHTS[item.rarity] || RARITY_WEIGHTS.common;
            
            // Добавляем предмет в массив согласно его весу
            for (let i = 0; i < weight; i++) {
                weightedItems.push(item);
            }
        });
        
        // Выбираем случайный предмет
        const randomIndex = Math.floor(Math.random() * weightedItems.length);
        return weightedItems[randomIndex];
    }

    /**
     * Рендеринг слотов рулетки
     */
    renderRouletteSlots(container) {
        this.rouletteItems.forEach((item, index) => {
            const itemElement = document.createElement('div');
            itemElement.className = `roulette-item rarity-${item.rarity}`;
            itemElement.dataset.index = index;
            
            itemElement.innerHTML = `
                <div class="item-image">
                    <img src="${item.image_url || 'assets/items/default.png'}" 
                         alt="${item.name}"
                         onerror="this.src='assets/items/default.png'">
                </div>
                <div class="item-name">${item.name}</div>
                <div class="item-value">${item.stars || 0} ⭐</div>
            `;
            
            container.appendChild(itemElement);
        });
    }

    /**
     * Настройка UI компонентов
     */
    setupUI() {
        // Инициализация Telegram WebApp
        this.initializeTelegramApp();
        
        // Обновляем баланс пользователя
        this.updateUserBalance();
    }

    /**
     * Настройка обработчиков событий
     */
    setupEventListeners() {
        // Кнопка открытия кейса
        const openButton = document.querySelector(UI_SELECTORS.OPEN_BUTTON);
        if (openButton) {
            openButton.addEventListener('click', () => this.handleOpenCase());
        }
        
        // Кнопка назад
        this.setupBackNavigation();
        
        // Обработчики баланса
        this.setupBalanceHandlers();
    }

    /**
     * Настройка навигации назад
     */
    setupBackNavigation() {
        const backButtons = document.querySelectorAll('.back-btn, .app-logo');
        backButtons.forEach(button => {
            button.addEventListener('click', () => {
                window.history.back();
            });
        });
        
        // Telegram WebApp back button
        if (window.Telegram?.WebApp?.BackButton) {
            window.Telegram.WebApp.BackButton.show();
            window.Telegram.WebApp.BackButton.onClick(() => {
                window.history.back();
            });
        }
    }

    /**
     * Настройка обработчиков баланса
     */
    setupBalanceHandlers() {
        const balanceWidget = document.querySelector('.balance-widget');
        if (balanceWidget) {
            balanceWidget.addEventListener('click', () => {
                window.location.href = 'balance.html';
            });
        }
    }

    /**
     * Обработка открытия кейса
     */
    async handleOpenCase() {
        if (this.isOpening) {
            console.log('⚠️ Кейс уже открывается');
            return;
        }
        
        try {
            // Проверяем достаточность средств
            if (!this.canAffordCase()) {
                this.showInsufficientFundsError();
                return;
            }
            
            // Проверяем авторизацию
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            this.isOpening = true;
            this.showLoadingState();
            
            // Отправляем запрос на открытие кейса
            const result = await window.apiClient.openCase(
                this.caseId, 
                window.gameState.currentUserId
            );
            
            if (!result.success) {
                throw new Error(result.message || 'Ошибка открытия кейса');
            }
            
            // Запускаем анимацию рулетки
            await this.animateRoulette(result.item);
            
            // Показываем результат
            this.showResult(result);
            
            // Обновляем баланс пользователя
            await this.updateUserBalance();
            
        } catch (error) {
            console.error('❌ Ошибка открытия кейса:', error);
            this.showErrorNotification(error.message);
        } finally {
            this.isOpening = false;
            this.hideLoadingState();
        }
    }

    /**
     * Проверка достаточности средств
     */
    canAffordCase() {
        const currentBalance = window.gameState?.getBalance() || 0;
        return currentBalance >= this.caseData.price_stars;
    }

    /**
     * Анимация рулетки
     */
    async animateRoulette(wonItem) {
        return new Promise((resolve) => {
            const rouletteLine = document.querySelector(UI_SELECTORS.ROULETTE_LINE);
            const container = document.querySelector(UI_SELECTORS.ROULETTE_CONTAINER);
            
            if (!rouletteLine || !container) {
                console.warn('⚠️ Элементы рулетки не найдены');
                resolve();
                return;
            }
            
            // Находим подходящий предмет в рулетке
            this.winnerIndex = this.findWinnerIndex(wonItem);
            
            // Рассчитываем позицию остановки
            const containerWidth = container.offsetWidth;
            const stopPosition = this.calculateStopPosition(containerWidth);
            
            // Добавляем класс анимации
            rouletteLine.classList.add(ANIMATION_CLASSES.SPINNING);
            
            // Применяем трансформацию
            rouletteLine.style.transform = `translateX(-${stopPosition}px)`;
            rouletteLine.style.transition = `transform ${ROULETTE_CONFIG.ANIMATION_DURATION}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`;
            
            // Завершаем анимацию
            setTimeout(() => {
                rouletteLine.classList.remove(ANIMATION_CLASSES.SPINNING);
                this.highlightWinner();
                resolve();
            }, ROULETTE_CONFIG.ANIMATION_DURATION);
        });
    }

    /**
     * Поиск индекса выигрышного предмета
     */
    findWinnerIndex(wonItem) {
        // Ищем предмет с таким же именем и редкостью
        for (let i = 0; i < this.rouletteItems.length; i++) {
            const item = this.rouletteItems[i];
            if (item.name === wonItem.name && item.rarity === wonItem.rarity) {
                return i;
            }
        }
        
        // Если не найден, возвращаем случайный индекс в средней части
        return Math.floor(ROULETTE_CONFIG.TOTAL_SLOTS / 2) + Math.floor(Math.random() * 10) - 5;
    }

    /**
     * Расчет позиции остановки рулетки
     */
    calculateStopPosition(containerWidth) {
        const centerOffset = containerWidth / 2;
        const itemPosition = this.winnerIndex * ROULETTE_CONFIG.SLOT_WIDTH;
        const randomOffset = (Math.random() - 0.5) * 40; // Небольшое случайное смещение
        
        return ROULETTE_CONFIG.SPIN_DISTANCE + itemPosition - centerOffset + randomOffset;
    }

    /**
     * Подсветка выигрышного предмета
     */
    highlightWinner() {
        if (this.winnerIndex === null) return;
        
        const winnerElement = document.querySelector(
            `[data-index="${this.winnerIndex}"]`
        );
        
        if (winnerElement) {
            winnerElement.classList.add(ANIMATION_CLASSES.WINNER);
            
            // Убираем подсветку через 3 секунды
            setTimeout(() => {
                winnerElement.classList.remove(ANIMATION_CLASSES.WINNER);
            }, 3000);
        }
    }

    /**
     * Показ результата открытия
     */
    showResult(result) {
        const resultData = {
            item: result.item,
            newBalance: result.new_balance || window.gameState.getBalance(),
            caseName: this.caseData.name
        };
        
        // Отправляем событие для показа модального окна результата
        window.dispatchEvent(new CustomEvent('caseOpened', {
            detail: resultData
        }));
        
        console.log('🎉 Результат кейса:', result.item.name);
    }

    /**
     * Обновление баланса пользователя
     */
    async updateUserBalance() {
        try {
            if (!window.gameState?.currentUserId) return;
            
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            const newBalance = user.balance_stars || 0;
            
            // Обновляем состояние игры
            window.gameState.updateBalance(newBalance);
            
            // Обновляем UI
            const balanceElement = document.querySelector(UI_SELECTORS.BALANCE);
            if (balanceElement) {
                balanceElement.textContent = newBalance.toLocaleString();
            }
            
        } catch (error) {
            console.error('❌ Ошибка обновления баланса:', error);
        }
    }

    /**
     * Инициализация Telegram WebApp
     */
    initializeTelegramApp() {
        if (!window.Telegram?.WebApp) return;
        
        const tg = window.Telegram.WebApp;
        
        // Настройка внешнего вида
        tg.setHeaderColor('#1a1a1a');
        tg.setBottomBarColor('#ffffff');
        
        // Разворачиваем приложение
        tg.expand();
        
        // Готовность приложения
        tg.ready();
        
        console.log('✅ Telegram WebApp инициализирован для страницы кейса');
    }

    // ===================================================================
    // UI УТИЛИТЫ
    // ===================================================================

    showLoadingState() {
        const loadingOverlay = document.querySelector(UI_SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'flex';
        }
        
        const openButton = document.querySelector(UI_SELECTORS.OPEN_BUTTON);
        if (openButton) {
            openButton.disabled = true;
            openButton.textContent = 'Открываем...';
        }
    }

    hideLoadingState() {
        const loadingOverlay = document.querySelector(UI_SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'none';
        }
        
        const openButton = document.querySelector(UI_SELECTORS.OPEN_BUTTON);
        if (openButton) {
            openButton.disabled = false;
            openButton.textContent = 'Открыть кейс';
        }
    }

    showInsufficientFundsError() {
        const needed = this.caseData.price_stars - (window.gameState?.getBalance() || 0);
        this.showErrorNotification(
            `Недостаточно средств. Нужно ещё ${needed.toLocaleString()} ⭐`
        );
    }

    showErrorNotification(message) {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, 'error');
        } else {
            console.error('ERROR:', message);
            alert(message);
        }
    }

    handleInitializationError(error) {
        console.error('❌ Критическая ошибка инициализации страницы кейса:', error);
        
        // Показываем сообщение об ошибке
        const errorElement = document.createElement('div');
        errorElement.className = 'initialization-error';
        errorElement.innerHTML = `
            <div class="error-content">
                <h3>Ошибка загрузки кейса</h3>
                <p>${error.message}</p>
                <button onclick="window.history.back()" class="btn btn-secondary">
                    Назад
                </button>
                <button onclick="window.location.reload()" class="btn btn-primary">
                    Попробовать снова
                </button>
            </div>
        `;
        
        document.body.appendChild(errorElement);
    }
}

// ===================================================================
// ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    window.casePage = new CasePageManager();
});

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CasePageManager;
}

console.log('✅ Case.js загружен (только API режим)');