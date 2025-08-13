/**
 * Main Page Manager - Production Version (API Only)
 * frontend/js/main.js
 * Основной менеджер главной страницы только с API интеграцией
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const API_CONFIG = {
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000,
    TIMEOUT: 10000
};

const UI_CONFIG = {
    CASE_ANIMATION_DELAY: 100,
    NOTIFICATION_DURATION: 3000,
    LOADING_MIN_TIME: 500
};

const SELECTORS = {
    BALANCE: '#balance',
    CASES_GRID: '.cases-grid',
    LOADING_OVERLAY: '.loading-overlay',
    REFRESH_INDICATOR: '.refresh-indicator'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС МЕНЕДЖЕРА ГЛАВНОЙ СТРАНИЦЫ
// ===================================================================

class MainPageManager {
    constructor() {
        this.cases = [];
        this.featuredCase = null;
        this.isLoading = false;
        this.isInitialized = false;
        
        this.init();
    }

    /**
     * Инициализация главной страницы
     */
    async init() {
        console.log('🏠 Инициализация главной страницы...');
        
        try {
            // Проверяем готовность API клиента
            await this.waitForAPIClient();
            
            // Инициализируем состояние игры
            if (window.gameState && !window.gameState.initialized) {
                await window.gameState.init();
            }
            
            // Загружаем данные
            await this.loadData();
            
            // Настраиваем UI
            this.setupUI();
            
            // Настраиваем обработчики событий
            this.setupEventListeners();
            
            this.isInitialized = true;
            console.log('✅ Главная страница инициализирована');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации главной страницы:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Ожидание готовности API клиента
     */
    async waitForAPIClient() {
        let attempts = 0;
        const maxAttempts = 10;
        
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
     * Загрузка данных с API
     */
    async loadData() {
        this.isLoading = true;
        this.showLoadingState();
        
        try {
            // Загружаем кейсы
            await this.loadCases();
            
            // Обновляем баланс пользователя
            await this.updateUserBalance();
            
            // Выбираем рекомендуемый кейс
            this.selectFeaturedCase();
            
        } catch (error) {
            console.error('❌ Ошибка загрузки данных:', error);
            throw error;
        } finally {
            this.isLoading = false;
            this.hideLoadingState();
        }
    }

    /**
     * Загрузка кейсов из API
     */
    async loadCases() {
        try {
            console.log('📦 Загрузка кейсов...');
            
            const response = await window.apiClient.getCases();
            this.cases = response.cases || response || [];
            
            console.log(`✅ Загружено ${this.cases.length} кейсов`);
            
            // Рендерим кейсы
            this.renderCases();
            
        } catch (error) {
            console.error('❌ Ошибка загрузки кейсов:', error);
            throw new Error('Не удалось загрузить кейсы');
        }
    }

    /**
     * Обновление баланса пользователя
     */
    async updateUserBalance() {
        try {
            if (!window.gameState?.currentUserId) {
                console.warn('⚠️ Пользователь не авторизован');
                return;
            }
            
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            const newBalance = user.balance_stars || 0;
            
            // Обновляем состояние игры
            window.gameState.updateBalance(newBalance);
            
            // Обновляем UI
            this.updateBalanceDisplay(newBalance);
            
        } catch (error) {
            console.error('❌ Ошибка обновления баланса:', error);
        }
    }

    /**
     * Выбор рекомендуемого кейса
     */
    selectFeaturedCase() {
        if (this.cases.length === 0) return;
        
        // Выбираем первый активный кейс как рекомендуемый
        this.featuredCase = this.cases.find(c => c.active !== false) || this.cases[0];
        
        if (this.featuredCase) {
            console.log(`⭐ Рекомендуемый кейс: ${this.featuredCase.name}`);
        }
    }

    /**
     * Рендеринг кейсов в UI
     */
    renderCases() {
        const casesGrid = document.querySelector(SELECTORS.CASES_GRID);
        if (!casesGrid) {
            console.warn('⚠️ Контейнер для кейсов не найден');
            return;
        }
        
        // Очищаем существующий контент
        casesGrid.innerHTML = '';
        
        if (this.cases.length === 0) {
            this.renderEmptyState(casesGrid);
            return;
        }
        
        // Рендерим каждый кейс
        this.cases.forEach((caseItem, index) => {
            const caseElement = this.createCaseElement(caseItem, index);
            casesGrid.appendChild(caseElement);
        });
    }

    /**
     * Создание элемента кейса
     */
    createCaseElement(caseItem, index) {
        const caseElement = document.createElement('div');
        caseElement.className = 'case-card';
        caseElement.style.animationDelay = `${index * UI_CONFIG.CASE_ANIMATION_DELAY}ms`;
        
        caseElement.innerHTML = `
            <div class="case-image">
                <img src="${caseItem.image_url || 'assets/cases/default.png'}" 
                     alt="${caseItem.name}"
                     onerror="this.src='assets/cases/default.png'">
            </div>
            <h3 class="case-title">${caseItem.name}</h3>
            <div class="case-price">
                <img src="assets/star_icon.png" alt="Stars">
                <span>${caseItem.price_stars.toLocaleString()}</span>
            </div>
        `;
        
        // Добавляем обработчик клика
        caseElement.addEventListener('click', () => this.handleCaseClick(caseItem));
        
        return caseElement;
    }

    /**
     * Обработка клика по кейсу
     */
    async handleCaseClick(caseItem) {
        try {
            // Проверяем достаточность средств
            if (!this.canAffordCase(caseItem)) {
                this.showInsufficientFundsNotification(caseItem);
                return;
            }
            
            // Переходим к странице кейса
            this.navigateToCase(caseItem.id);
            
        } catch (error) {
            console.error('❌ Ошибка обработки клика по кейсу:', error);
            this.showErrorNotification('Ошибка открытия кейса');
        }
    }

    /**
     * Проверка достаточности средств
     */
    canAffordCase(caseItem) {
        const currentBalance = window.gameState?.getBalance() || 0;
        return currentBalance >= caseItem.price_stars;
    }

    /**
     * Переход к странице кейса
     */
    navigateToCase(caseId) {
        window.location.href = `case.html?id=${caseId}`;
    }

    /**
     * Рендеринг пустого состояния
     */
    renderEmptyState(container) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📦</div>
                <h3>Кейсы не найдены</h3>
                <p>Кейсы временно недоступны. Попробуйте обновить страницу.</p>
                <button class="btn btn-primary" onclick="window.location.reload()">
                    Обновить
                </button>
            </div>
        `;
    }

    /**
     * Настройка UI компонентов
     */
    setupUI() {
        // Настраиваем Telegram WebApp
        this.initializeTelegramApp();
        
        // Обновляем заголовок страницы
        document.title = 'CrazyGift - Главная';
    }

    /**
     * Настройка обработчиков событий
     */
    setupEventListeners() {
        // Pull-to-refresh
        this.setupPullToRefresh();
        
        // Обработчики навигации
        this.setupNavigation();
        
        // Обработчики баланса
        this.setupBalanceHandlers();
    }

    /**
     * Настройка pull-to-refresh
     */
    setupPullToRefresh() {
        let startY = 0;
        let currentY = 0;
        let pullDistance = 0;
        const threshold = 150;
        
        document.addEventListener('touchstart', (e) => {
            startY = e.touches[0].clientY;
        });
        
        document.addEventListener('touchmove', (e) => {
            if (window.scrollY > 0) return;
            
            currentY = e.touches[0].clientY;
            pullDistance = currentY - startY;
            
            if (pullDistance > 50) {
                e.preventDefault();
                this.showRefreshIndicator(pullDistance);
            }
        });
        
        document.addEventListener('touchend', async () => {
            if (pullDistance > threshold) {
                await this.refreshData();
            }
            this.hideRefreshIndicator();
            pullDistance = 0;
        });
    }

    /**
     * Настройка навигации
     */
    setupNavigation() {
        // Навигация по нижней панели
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const href = item.getAttribute('href');
                if (href) {
                    window.location.href = href;
                }
            });
        });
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
     * Обновление данных
     */
    async refreshData() {
        console.log('🔄 Обновление данных...');
        
        try {
            await this.loadData();
            this.showSuccessNotification('Данные обновлены');
        } catch (error) {
            console.error('❌ Ошибка обновления данных:', error);
            this.showErrorNotification('Ошибка обновления данных');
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
        
        console.log('✅ Telegram WebApp инициализирован');
    }

    // ===================================================================
    // UI УТИЛИТЫ
    // ===================================================================

    showLoadingState() {
        const loadingOverlay = document.querySelector(SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'flex';
        }
    }

    hideLoadingState() {
        const loadingOverlay = document.querySelector(SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'none';
        }
    }

    updateBalanceDisplay(balance) {
        const balanceElement = document.querySelector(SELECTORS.BALANCE);
        if (balanceElement) {
            balanceElement.textContent = balance.toLocaleString();
        }
    }

    showRefreshIndicator(distance) {
        let indicator = document.querySelector(SELECTORS.REFRESH_INDICATOR);
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.className = 'refresh-indicator';
            indicator.textContent = 'Потяните для обновления';
            document.body.appendChild(indicator);
        }
        
        const opacity = Math.min(distance / 150, 1);
        indicator.style.opacity = opacity;
    }

    hideRefreshIndicator() {
        const indicator = document.querySelector(SELECTORS.REFRESH_INDICATOR);
        if (indicator) {
            indicator.style.opacity = '0';
            setTimeout(() => indicator.remove(), 300);
        }
    }

    showSuccessNotification(message) {
        this.showNotification(message, 'success');
    }

    showErrorNotification(message) {
        this.showNotification(message, 'error');
    }

    showInsufficientFundsNotification(caseItem) {
        const needed = caseItem.price_stars - (window.gameState?.getBalance() || 0);
        this.showNotification(
            `Недостаточно средств. Нужно ещё ${needed.toLocaleString()} ⭐`,
            'warning'
        );
    }

    showNotification(message, type = 'info') {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    handleInitializationError(error) {
        console.error('❌ Критическая ошибка инициализации:', error);
        
        // Показываем сообщение об ошибке
        const errorElement = document.createElement('div');
        errorElement.className = 'initialization-error';
        errorElement.innerHTML = `
            <div class="error-content">
                <h3>Ошибка загрузки</h3>
                <p>Не удалось подключиться к серверу</p>
                <button onclick="window.location.reload()" class="btn btn-primary">
                    Попробовать снова
                </button>
            </div>
        `;
        
        document.body.appendChild(errorElement);
    }

    // ===================================================================
    // ПУБЛИЧНЫЕ МЕТОДЫ
    // ===================================================================

    /**
     * Получение кейса по ID
     */
    getCaseById(caseId) {
        return this.cases.find(c => c.id === caseId);
    }

    /**
     * Проверка готовности страницы
     */
    isReady() {
        return this.isInitialized && !this.isLoading;
    }
}

// ===================================================================
// ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр
window.mainPage = new MainPageManager();

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MainPageManager;
}

console.log('✅ Main.js загружен (только API режим)');