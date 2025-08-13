/**
 * Profile Page Manager - Production Version (API Only)
 * frontend/js/profile/profile.js
 * Менеджер страницы профиля только с API интеграцией
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const PROFILE_CONFIG = {
    ITEMS_PER_PAGE: 20,
    ANIMATION_DELAY: 100,
    REFRESH_COOLDOWN: 2000
};

const INVENTORY_FILTERS = [
    { id: 'all', name: 'Все предметы', icon: '📦' },
    { id: 'common', name: 'Обычные', icon: '⚪' },
    { id: 'rare', name: 'Редкие', icon: '🔵' },
    { id: 'epic', name: 'Эпические', icon: '🟣' },
    { id: 'legendary', name: 'Легендарные', icon: '🟡' },
    { id: 'mythic', name: 'Мифические', icon: '🔴' }
];

const UI_SELECTORS = {
    BALANCE: '#balance',
    PROFILE_NAME: '.profile-name',
    PROFILE_STATS: '.profile-stats',
    INVENTORY_GRID: '.inventory-grid',
    INVENTORY_FILTERS: '.inventory-filters',
    LOADING_OVERLAY: '.loading-overlay',
    EMPTY_STATE: '.empty-state',
    SELL_MODAL: '#sellModal',
    WITHDRAW_MODAL: '#withdrawModal'
};

const MODAL_CLASSES = {
    SHOW: 'show',
    OVERLAY: 'modal-overlay',
    CLOSE: 'modal-close'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС МЕНЕДЖЕРА ПРОФИЛЯ
// ===================================================================

class ProfilePageManager {
    constructor() {
        this.userProfile = null;
        this.inventoryItems = [];
        this.filteredItems = [];
        this.currentFilter = 'all';
        this.isLoading = false;
        this.selectedItem = null;
        this.lastRefresh = 0;
        
        this.init();
    }

    /**
     * Инициализация страницы профиля
     */
    async init() {
        console.log('👤 Инициализация страницы профиля...');
        
        try {
            // Ждем готовности API клиента
            await this.waitForAPIClient();
            
            // Загружаем данные профиля
            await this.loadProfileData();
            
            // Загружаем инвентарь
            await this.loadInventoryData();
            
            // Настраиваем UI
            this.setupUI();
            
            // Настраиваем обработчики событий
            this.setupEventListeners();
            
            console.log('✅ Страница профиля инициализирована');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации страницы профиля:', error);
            this.handleInitializationError(error);
        }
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
        
        const isAvailable = await window.apiClient.checkAvailability();
        if (!isAvailable) {
            throw new Error('API сервер недоступен');
        }
    }

    /**
     * Загрузка данных профиля
     */
    async loadProfileData() {
        try {
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            // Загружаем основные данные пользователя
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            
            // Загружаем статистику пользователя
            const stats = await window.apiClient.getUserStats(window.gameState.currentUserId);
            
            this.userProfile = {
                ...user,
                stats: stats
            };
            
            console.log('✅ Данные профиля загружены');
            
        } catch (error) {
            console.error('❌ Ошибка загрузки данных профиля:', error);
            throw error;
        }
    }

    /**
     * Загрузка данных инвентаря
     */
    async loadInventoryData() {
        try {
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            this.isLoading = true;
            this.showLoadingState();
            
            const inventoryResponse = await window.apiClient.getInventory(window.gameState.currentUserId);
            this.inventoryItems = inventoryResponse.items || [];
            
            // Применяем текущий фильтр
            this.applyFilter(this.currentFilter);
            
            console.log(`✅ Инвентарь загружен: ${this.inventoryItems.length} предметов`);
            
        } catch (error) {
            console.error('❌ Ошибка загрузки инвентаря:', error);
            this.inventoryItems = [];
            this.filteredItems = [];
        } finally {
            this.isLoading = false;
            this.hideLoadingState();
        }
    }

    /**
     * Настройка UI компонентов
     */
    setupUI() {
        // Обновляем информацию профиля
        this.updateProfileDisplay();
        
        // Создаем фильтры инвентаря
        this.createInventoryFilters();
        
        // Рендерим инвентарь
        this.renderInventory();
        
        // Обновляем баланс
        this.updateBalance();
        
        // Инициализируем Telegram WebApp
        this.initializeTelegramApp();
    }

    /**
     * Обновление отображения профиля
     */
    updateProfileDisplay() {
        if (!this.userProfile) return;
        
        // Обновляем имя пользователя
        const nameElement = document.querySelector(UI_SELECTORS.PROFILE_NAME);
        if (nameElement) {
            const displayName = this.userProfile.first_name || 
                               this.userProfile.username || 
                               `User ${this.userProfile.id}`;
            nameElement.textContent = displayName;
        }
        
        // Обновляем статистику профиля
        const statsElement = document.querySelector(UI_SELECTORS.PROFILE_STATS);
        if (statsElement && this.userProfile.stats) {
            statsElement.innerHTML = `
                <div class="stat-item">
                    <span class="stat-value">${this.userProfile.stats.total_cases_opened || 0}</span>
                    <span class="stat-label">Кейсов открыто</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${this.userProfile.stats.total_spent || 0}</span>
                    <span class="stat-label">Потрачено звезд</span>
                </div>
                <div class="stat-item">
                    <span class="stat-value">${this.inventoryItems.length}</span>
                    <span class="stat-label">Предметов в инвентаре</span>
                </div>
            `;
        }
    }

    /**
     * Создание фильтров инвентаря
     */
    createInventoryFilters() {
        const filtersContainer = document.querySelector(UI_SELECTORS.INVENTORY_FILTERS);
        if (!filtersContainer) return;
        
        filtersContainer.innerHTML = '';
        
        INVENTORY_FILTERS.forEach(filter => {
            const filterButton = document.createElement('button');
            filterButton.className = `filter-btn ${filter.id === this.currentFilter ? 'active' : ''}`;
            filterButton.dataset.filter = filter.id;
            
            filterButton.innerHTML = `
                <span class="filter-icon">${filter.icon}</span>
                <span class="filter-name">${filter.name}</span>
            `;
            
            filterButton.addEventListener('click', () => {
                this.setFilter(filter.id);
            });
            
            filtersContainer.appendChild(filterButton);
        });
    }

    /**
     * Установка фильтра инвентаря
     */
    setFilter(filterId) {
        this.currentFilter = filterId;
        
        // Обновляем активный фильтр в UI
        const filterButtons = document.querySelectorAll('.filter-btn');
        filterButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filterId);
        });
        
        // Применяем фильтр
        this.applyFilter(filterId);
        
        // Рендерим отфильтрованные предметы
        this.renderInventory();
    }

    /**
     * Применение фильтра к инвентарю
     */
    applyFilter(filterId) {
        if (filterId === 'all') {
            this.filteredItems = [...this.inventoryItems];
        } else {
            this.filteredItems = this.inventoryItems.filter(
                item => item.rarity === filterId
            );
        }
        
        console.log(`🔍 Фильтр "${filterId}": ${this.filteredItems.length} предметов`);
    }

    /**
     * Рендеринг инвентаря
     */
    renderInventory() {
        const inventoryGrid = document.querySelector(UI_SELECTORS.INVENTORY_GRID);
        if (!inventoryGrid) return;
        
        // Очищаем контейнер
        inventoryGrid.innerHTML = '';
        
        if (this.filteredItems.length === 0) {
            this.renderEmptyInventory(inventoryGrid);
            return;
        }
        
        // Рендерим предметы
        this.filteredItems.forEach((item, index) => {
            const itemElement = this.createInventoryItemElement(item, index);
            inventoryGrid.appendChild(itemElement);
        });
    }

    /**
     * Создание элемента предмета инвентаря
     */
    createInventoryItemElement(item, index) {
        const itemElement = document.createElement('div');
        itemElement.className = `inventory-item rarity-${item.rarity}`;
        itemElement.style.animationDelay = `${index * PROFILE_CONFIG.ANIMATION_DELAY}ms`;
        itemElement.dataset.itemId = item.id;
        
        itemElement.innerHTML = `
            <div class="item-image">
                <img src="${item.image_url || 'assets/items/default.png'}" 
                     alt="${item.name}"
                     onerror="this.src='assets/items/default.png'">
            </div>
            <div class="item-info">
                <div class="item-name">${item.name}</div>
                <div class="item-value">${item.item_stars || 0} ⭐</div>
            </div>
            <div class="item-actions">
                <button class="btn btn-small btn-secondary" onclick="window.profilePage.sellItem(${item.id})">
                    Продать
                </button>
                <button class="btn btn-small btn-primary" onclick="window.profilePage.withdrawItem(${item.id})">
                    Вывести
                </button>
            </div>
        `;
        
        return itemElement;
    }

    /**
     * Рендеринг пустого инвентаря
     */
    renderEmptyInventory(container) {
        const emptyMessage = this.currentFilter === 'all' 
            ? 'Ваш инвентарь пуст'
            : `Нет предметов категории "${INVENTORY_FILTERS.find(f => f.id === this.currentFilter)?.name}"`;
            
        container.innerHTML = `
            <div class="empty-inventory">
                <div class="empty-icon">📦</div>
                <h3>${emptyMessage}</h3>
                <p>Откройте кейсы, чтобы получить предметы</p>
                <button onclick="window.location.href='index.html'" class="btn btn-primary">
                    Открыть кейсы
                </button>
            </div>
        `;
    }

    /**
     * Настройка обработчиков событий
     */
    setupEventListeners() {
        // Pull-to-refresh
        this.setupPullToRefresh();
        
        // Навигация
        this.setupNavigation();
        
        // Модальные окна
        this.setupModalHandlers();
        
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
            }
        });
        
        document.addEventListener('touchend', async () => {
            if (pullDistance > threshold) {
                await this.refreshProfile();
            }
            pullDistance = 0;
        });
    }

    /**
     * Настройка навигации
     */
    setupNavigation() {
        const backButtons = document.querySelectorAll('.back-btn, .app-logo');
        backButtons.forEach(button => {
            button.addEventListener('click', () => {
                window.history.back();
            });
        });
    }

    /**
     * Настройка обработчиков модальных окон
     */
    setupModalHandlers() {
        // Закрытие по клику на overlay
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains(MODAL_CLASSES.OVERLAY)) {
                this.closeAllModals();
            }
        });
        
        // Закрытие по кнопке
        const closeButtons = document.querySelectorAll(`.${MODAL_CLASSES.CLOSE}`);
        closeButtons.forEach(btn => {
            btn.addEventListener('click', () => this.closeAllModals());
        });
        
        // Закрытие по Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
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

    // ===================================================================
    // МЕТОДЫ ДЕЙСТВИЙ С ПРЕДМЕТАМИ
    // ===================================================================

    /**
     * Продажа предмета
     */
    async sellItem(itemId) {
        try {
            const item = this.inventoryItems.find(i => i.id === itemId);
            if (!item) {
                throw new Error('Предмет не найден');
            }
            
            // Подтверждение продажи
            const confirmed = confirm(
                `Продать "${item.name}" за ${item.item_stars || 0} ⭐?`
            );
            
            if (!confirmed) return;
            
            // Показываем загрузку
            this.showItemLoading(itemId, 'Продаем...');
            
            // Отправляем запрос на продажу
            const result = await window.apiClient.sellItem(itemId, window.gameState.currentUserId);
            
            if (result.success) {
                // Обновляем баланс
                await this.updateBalance();
                
                // Удаляем предмет из инвентаря
                this.removeItemFromInventory(itemId);
                
                this.showSuccessNotification(
                    `Предмет продан! Получено: ${result.earned_stars} ⭐`
                );
            } else {
                throw new Error(result.message || 'Ошибка продажи предмета');
            }
            
        } catch (error) {
            console.error('❌ Ошибка продажи предмета:', error);
            this.showErrorNotification(error.message);
        } finally {
            this.hideItemLoading(itemId);
        }
    }

    /**
     * Запрос на вывод предмета
     */
    async withdrawItem(itemId) {
        try {
            const item = this.inventoryItems.find(i => i.id === itemId);
            if (!item) {
                throw new Error('Предмет не найден');
            }
            
            // Подтверждение вывода
            const confirmed = confirm(
                `Запросить вывод "${item.name}"?`
            );
            
            if (!confirmed) return;
            
            // Показываем загрузку
            this.showItemLoading(itemId, 'Обрабатываем...');
            
            // Отправляем запрос на вывод
            const result = await window.apiClient.withdrawItem(itemId, window.gameState.currentUserId);
            
            if (result.success) {
                this.showSuccessNotification(
                    'Запрос на вывод отправлен! Мы свяжемся с вами в ближайшее время.'
                );
                
                // Обновляем статус предмета
                this.updateItemStatus(itemId, 'withdrawal_requested');
            } else {
                throw new Error(result.message || 'Ошибка запроса вывода');
            }
            
        } catch (error) {
            console.error('❌ Ошибка запроса вывода:', error);
            this.showErrorNotification(error.message);
        } finally {
            this.hideItemLoading(itemId);
        }
    }

    /**
     * Удаление предмета из инвентаря
     */
    removeItemFromInventory(itemId) {
        this.inventoryItems = this.inventoryItems.filter(item => item.id !== itemId);
        this.applyFilter(this.currentFilter);
        this.renderInventory();
        this.updateProfileDisplay();
    }

    /**
     * Обновление статуса предмета
     */
    updateItemStatus(itemId, status) {
        const item = this.inventoryItems.find(i => i.id === itemId);
        if (item) {
            item.status = status;
            this.renderInventory();
        }
    }

    // ===================================================================
    // МЕТОДЫ ОБНОВЛЕНИЯ ДАННЫХ
    // ===================================================================

    /**
     * Обновление профиля
     */
    async refreshProfile() {
        const now = Date.now();
        
        // Проверяем cooldown
        if (now - this.lastRefresh < PROFILE_CONFIG.REFRESH_COOLDOWN) {
            console.log('⚠️ Cooldown активен, пропускаем обновление');
            return;
        }
        
        this.lastRefresh = now;
        
        try {
            console.log('🔄 Обновление профиля...');
            
            // Загружаем свежие данные
            await Promise.all([
                this.loadProfileData(),
                this.loadInventoryData()
            ]);
            
            // Обновляем UI
            this.updateProfileDisplay();
            this.renderInventory();
            await this.updateBalance();
            
            this.showSuccessNotification('Профиль обновлен');
            
        } catch (error) {
            console.error('❌ Ошибка обновления профиля:', error);
            this.showErrorNotification('Ошибка обновления профиля');
        }
    }

    /**
     * Обновление баланса пользователя
     */
    async updateBalance() {
        try {
            if (!window.gameState?.currentUserId) return;
            
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            const newBalance = user.balance_stars || 0;
            
            // Обновляем глобальное состояние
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

    // ===================================================================
    // TELEGRAM WEBAPP ИНТЕГРАЦИЯ
    // ===================================================================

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
        
        // Настраиваем кнопку назад
        if (tg.BackButton) {
            tg.BackButton.show();
            tg.BackButton.onClick(() => {
                window.history.back();
            });
        }
        
        // Готовность приложения
        tg.ready();
        
        console.log('✅ Telegram WebApp инициализирован для профиля');
    }

    // ===================================================================
    // UI УТИЛИТЫ
    // ===================================================================

    showLoadingState() {
        const loadingOverlay = document.querySelector(UI_SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'flex';
        }
    }

    hideLoadingState() {
        const loadingOverlay = document.querySelector(UI_SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'none';
        }
    }

    showItemLoading(itemId, message) {
        const itemElement = document.querySelector(`[data-item-id="${itemId}"]`);
        if (itemElement) {
            const actions = itemElement.querySelector('.item-actions');
            if (actions) {
                actions.innerHTML = `<span class="loading-text">${message}</span>`;
            }
        }
    }

    hideItemLoading(itemId) {
        const itemElement = document.querySelector(`[data-item-id="${itemId}"]`);
        if (itemElement) {
            const item = this.inventoryItems.find(i => i.id == itemId);
            if (item) {
                const actions = itemElement.querySelector('.item-actions');
                if (actions) {
                    actions.innerHTML = `
                        <button class="btn btn-small btn-secondary" onclick="window.profilePage.sellItem(${item.id})">
                            Продать
                        </button>
                        <button class="btn btn-small btn-primary" onclick="window.profilePage.withdrawItem(${item.id})">
                            Вывести
                        </button>
                    `;
                }
            }
        }
    }

    closeAllModals() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            modal.classList.remove(MODAL_CLASSES.SHOW);
        });
    }

    showSuccessNotification(message) {
        this.showNotification(message, 'success');
    }

    showErrorNotification(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type = 'info') {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    handleInitializationError(error) {
        console.error('❌ Критическая ошибка инициализации профиля:', error);
        
        const errorElement = document.createElement('div');
        errorElement.className = 'initialization-error';
        errorElement.innerHTML = `
            <div class="error-content">
                <h3>Ошибка загрузки профиля</h3>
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
// ГЛОБАЛЬНЫЕ ФУНКЦИИ ДЛЯ СОВМЕСТИМОСТИ
// ===================================================================

// Функции для вызова из HTML
window.sellInventoryItem = (itemId) => window.profilePage?.sellItem(itemId);
window.withdrawInventoryItem = (itemId) => window.profilePage?.withdrawItem(itemId);
window.setInventoryFilter = (filterId) => window.profilePage?.setFilter(filterId);
window.refreshProfileData = () => window.profilePage?.refreshProfile();

// ===================================================================
// ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    window.profilePage = new ProfilePageManager();
});

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ProfilePageManager;
}

console.log('✅ Profile.js загружен (только API режим)');