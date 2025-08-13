/**
 * Balance Page Manager - Production Version (API Only)
 * frontend/js/balance/balance.js
 * Менеджер страницы пополнения баланса только с API интеграцией
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const BALANCE_CONFIG = {
    MIN_STARS_AMOUNT: 50,
    MAX_STARS_AMOUNT: 100000,
    MIN_TON_AMOUNT: 0.1,
    MAX_TON_AMOUNT: 1000,
    TON_TO_STARS_RATE: 100, // 1 TON = 100 STARS
    PAYMENT_TIMEOUT: 60000
};

const PAYMENT_METHODS = [
    {
        id: 'stars',
        name: 'Telegram Stars',
        description: 'Быстрый и безопасный способ пополнения',
        icon: '⭐',
        recommended: true,
        fee: 'Без комиссии',
        minAmount: BALANCE_CONFIG.MIN_STARS_AMOUNT,
        maxAmount: BALANCE_CONFIG.MAX_STARS_AMOUNT
    },
    {
        id: 'ton',
        name: 'TON Wallet',
        description: 'Пополнение через TON блокчейн',
        icon: '💎',
        recommended: false,
        fee: 'Комиссия сети',
        minAmount: BALANCE_CONFIG.MIN_TON_AMOUNT,
        maxAmount: BALANCE_CONFIG.MAX_TON_AMOUNT
    }
];

const QUICK_AMOUNTS = {
    stars: [100, 500, 1000, 2500, 5000, 10000],
    ton: [0.5, 1, 2.5, 5, 10, 25]
};

const UI_SELECTORS = {
    BALANCE: '#balance',
    PAYMENT_METHODS: '.payment-methods-grid',
    AMOUNT_INPUT: '#paymentAmount',
    QUICK_AMOUNTS: '.quick-amounts-grid',
    PAYMENT_BUTTON: '.process-payment-btn',
    LOADING_OVERLAY: '.loading-overlay'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС МЕНЕДЖЕРА БАЛАНСА
// ===================================================================

class BalancePageManager {
    constructor() {
        this.selectedMethod = 'stars';
        this.currentAmount = 0;
        this.isProcessing = false;
        this.exchangeRates = {};
        
        this.init();
    }

    /**
     * Инициализация страницы пополнения
     */
    async init() {
        console.log('💰 Инициализация страницы пополнения...');
        
        try {
            // Ждем готовности API клиента
            await this.waitForAPIClient();
            
            // Загружаем курсы валют
            await this.loadExchangeRates();
            
            // Настраиваем UI
            this.setupUI();
            
            // Настраиваем обработчики событий
            this.setupEventListeners();
            
            // Обновляем баланс
            await this.updateBalance();
            
            console.log('✅ Страница пополнения инициализирована');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации страницы пополнения:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Ожидание готовности API клиента
     */
    async waitForAPIClient() {
        let attempts = 0;
        const maxAttempts = 50;
        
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
     * Загрузка курсов валют
     */
    async loadExchangeRates() {
        try {
            // В реальном приложении здесь должен быть API call для получения актуальных курсов
            this.exchangeRates = {
                TON_TO_STARS: BALANCE_CONFIG.TON_TO_STARS_RATE,
                STARS_TO_TON: 1 / BALANCE_CONFIG.TON_TO_STARS_RATE
            };
            
            console.log('✅ Курсы валют загружены:', this.exchangeRates);
            
        } catch (error) {
            console.error('❌ Ошибка загрузки курсов валют:', error);
            // Используем статичные курсы как fallback
            this.exchangeRates = {
                TON_TO_STARS: BALANCE_CONFIG.TON_TO_STARS_RATE,
                STARS_TO_TON: 1 / BALANCE_CONFIG.TON_TO_STARS_RATE
            };
        }
    }

    /**
     * Настройка UI компонентов
     */
    setupUI() {
        // Рендерим методы оплаты
        this.renderPaymentMethods();
        
        // Рендерим быстрые суммы
        this.renderQuickAmounts();
        
        // Устанавливаем начальные значения
        this.selectPaymentMethod('stars');
        
        // Инициализируем Telegram WebApp
        this.initializeTelegramApp();
    }

    /**
     * Рендеринг методов оплаты
     */
    renderPaymentMethods() {
        const container = document.querySelector(UI_SELECTORS.PAYMENT_METHODS);
        if (!container) return;
        
        container.innerHTML = '';
        
        PAYMENT_METHODS.forEach(method => {
            const methodElement = document.createElement('button');
            methodElement.className = `payment-method-btn ${method.id}`;
            methodElement.dataset.method = method.id;
            
            methodElement.innerHTML = `
                <div class="payment-method-content">
                    <div class="payment-icon">${method.icon}</div>
                    <div class="payment-info">
                        <div class="payment-name">${method.name}</div>
                        <div class="payment-desc">${method.description}</div>
                        <div class="payment-fee">${method.fee}</div>
                    </div>
                    ${method.recommended ? '<div class="recommended-badge">Рекомендуется</div>' : ''}
                </div>
            `;
            
            methodElement.addEventListener('click', () => {
                this.selectPaymentMethod(method.id);
            });
            
            container.appendChild(methodElement);
        });
    }

    /**
     * Рендеринг быстрых сумм
     */
    renderQuickAmounts() {
        const container = document.querySelector(UI_SELECTORS.QUICK_AMOUNTS);
        if (!container) return;
        
        this.updateQuickAmounts();
    }

    /**
     * Обновление быстрых сумм для выбранного метода
     */
    updateQuickAmounts() {
        const container = document.querySelector(UI_SELECTORS.QUICK_AMOUNTS);
        if (!container) return;
        
        container.innerHTML = '';
        
        const amounts = QUICK_AMOUNTS[this.selectedMethod] || [];
        const currency = this.selectedMethod === 'stars' ? '⭐' : 'TON';
        
        amounts.forEach(amount => {
            const amountButton = document.createElement('button');
            amountButton.className = 'quick-amount-btn';
            amountButton.textContent = `${amount} ${currency}`;
            
            amountButton.addEventListener('click', () => {
                this.setAmount(amount);
            });
            
            container.appendChild(amountButton);
        });
    }

    /**
     * Выбор метода оплаты
     */
    selectPaymentMethod(methodId) {
        this.selectedMethod = methodId;
        
        // Обновляем активный метод в UI
        const methodButtons = document.querySelectorAll('.payment-method-btn');
        methodButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.method === methodId);
        });
        
        // Обновляем быстрые суммы
        this.updateQuickAmounts();
        
        // Обновляем поле ввода суммы
        this.updateAmountInput();
        
        // Сбрасываем текущую сумму
        this.setAmount(0);
        
        console.log(`💳 Выбран метод оплаты: ${methodId}`);
    }

    /**
     * Обновление поля ввода суммы
     */
    updateAmountInput() {
        const input = document.querySelector(UI_SELECTORS.AMOUNT_INPUT);
        if (!input) return;
        
        const method = PAYMENT_METHODS.find(m => m.id === this.selectedMethod);
        if (!method) return;
        
        input.placeholder = `От ${method.minAmount} до ${method.maxAmount}`;
        input.min = method.minAmount;
        input.max = method.maxAmount;
        input.step = this.selectedMethod === 'ton' ? '0.1' : '1';
    }

    /**
     * Установка суммы
     */
    setAmount(amount) {
        this.currentAmount = parseFloat(amount) || 0;
        
        // Обновляем поле ввода
        const input = document.querySelector(UI_SELECTORS.AMOUNT_INPUT);
        if (input) {
            input.value = this.currentAmount;
        }
        
        // Обновляем кнопку оплаты
        this.updatePaymentButton();
        
        // Показываем эквивалент в другой валюте
        this.updateEquivalentDisplay();
    }

    /**
     * Обновление отображения эквивалента
     */
    updateEquivalentDisplay() {
        const equivalentElement = document.querySelector('.amount-equivalent');
        if (!equivalentElement || this.currentAmount <= 0) {
            if (equivalentElement) equivalentElement.textContent = '';
            return;
        }
        
        let equivalent = '';
        
        if (this.selectedMethod === 'stars') {
            const tonAmount = (this.currentAmount * this.exchangeRates.STARS_TO_TON).toFixed(2);
            equivalent = `≈ ${tonAmount} TON`;
        } else {
            const starsAmount = Math.floor(this.currentAmount * this.exchangeRates.TON_TO_STARS);
            equivalent = `≈ ${starsAmount.toLocaleString()} ⭐`;
        }
        
        equivalentElement.textContent = equivalent;
    }

    /**
     * Обновление кнопки оплаты
     */
    updatePaymentButton() {
        const button = document.querySelector(UI_SELECTORS.PAYMENT_BUTTON);
        if (!button) return;
        
        const method = PAYMENT_METHODS.find(m => m.id === this.selectedMethod);
        if (!method) return;
        
        button.disabled = this.currentAmount < method.minAmount || 
                         this.currentAmount > method.maxAmount ||
                         this.isProcessing;
        
        if (this.isProcessing) {
            button.textContent = 'Обработка...';
        } else if (this.currentAmount < method.minAmount) {
            button.textContent = `Минимум ${method.minAmount} ${this.selectedMethod === 'stars' ? '⭐' : 'TON'}`;
        } else if (this.currentAmount > method.maxAmount) {
            button.textContent = `Максимум ${method.maxAmount} ${this.selectedMethod === 'stars' ? '⭐' : 'TON'}`;
        } else {
            const currency = this.selectedMethod === 'stars' ? '⭐' : 'TON';
            button.textContent = `Пополнить на ${this.currentAmount} ${currency}`;
        }
    }

    /**
     * Настройка обработчиков событий
     */
    setupEventListeners() {
        // Поле ввода суммы
        const amountInput = document.querySelector(UI_SELECTORS.AMOUNT_INPUT);
        if (amountInput) {
            amountInput.addEventListener('input', (e) => {
                this.setAmount(e.target.value);
            });
        }
        
        // Кнопка оплаты
        const paymentButton = document.querySelector(UI_SELECTORS.PAYMENT_BUTTON);
        if (paymentButton) {
            paymentButton.addEventListener('click', () => {
                this.processPayment();
            });
        }
        
        // Навигация
        this.setupNavigation();
        
        // Обработчики баланса
        this.setupBalanceHandlers();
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
     * Настройка обработчиков баланса
     */
    setupBalanceHandlers() {
        const balanceWidget = document.querySelector('.balance-widget');
        if (balanceWidget) {
            balanceWidget.addEventListener('click', () => {
                // Обновляем баланс при клике
                this.updateBalance();
            });
        }
    }

    // ===================================================================
    // МЕТОДЫ ОБРАБОТКИ ПЛАТЕЖЕЙ
    // ===================================================================

    /**
     * Обработка платежа
     */
    async processPayment() {
        if (this.isProcessing) {
            console.log('⚠️ Платеж уже обрабатывается');
            return;
        }
        
        try {
            // Валидация суммы
            const validation = this.validateAmount();
            if (!validation.valid) {
                this.showErrorNotification(validation.message);
                return;
            }
            
            // Проверяем авторизацию
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            this.isProcessing = true;
            this.showLoadingState();
            
            let result;
            
            if (this.selectedMethod === 'stars') {
                result = await this.processStarsPayment();
            } else if (this.selectedMethod === 'ton') {
                result = await this.processTonPayment();
            } else {
                throw new Error('Неизвестный метод оплаты');
            }
            
            // Обрабатываем результат
            await this.handlePaymentResult(result);
            
        } catch (error) {
            console.error('❌ Ошибка обработки платежа:', error);
            this.handlePaymentError(error);
        } finally {
            this.isProcessing = false;
            this.hideLoadingState();
            this.updatePaymentButton();
        }
    }

    /**
     * Валидация суммы платежа
     */
    validateAmount() {
        const method = PAYMENT_METHODS.find(m => m.id === this.selectedMethod);
        if (!method) {
            return { valid: false, message: 'Неизвестный метод оплаты' };
        }
        
        if (this.currentAmount < method.minAmount) {
            return { 
                valid: false, 
                message: `Минимальная сумма: ${method.minAmount} ${this.selectedMethod === 'stars' ? '⭐' : 'TON'}`
            };
        }
        
        if (this.currentAmount > method.maxAmount) {
            return { 
                valid: false, 
                message: `Максимальная сумма: ${method.maxAmount} ${this.selectedMethod === 'stars' ? '⭐' : 'TON'}`
            };
        }
        
        return { valid: true };
    }

    /**
     * Обработка платежа через Telegram Stars
     */
    async processStarsPayment() {
        try {
            console.log(`⭐ Создание Stars инвойса на ${this.currentAmount} звезд`);
            
            const response = await window.apiClient.createStarsInvoice(
                window.gameState.currentUserId,
                this.currentAmount
            );
            
            if (!response.success) {
                throw new Error(response.message || 'Ошибка создания инвойса');
            }
            
            // Открываем инвойс в Telegram
            if (window.Telegram?.WebApp && response.invoice_link) {
                window.Telegram.WebApp.openInvoice(response.invoice_link, (status) => {
                    this.handleTelegramInvoiceResult(status, response.transaction_id);
                });
            } else {
                throw new Error('Telegram WebApp недоступен');
            }
            
            return response;
            
        } catch (error) {
            console.error('❌ Ошибка Stars платежа:', error);
            throw error;
        }
    }

    /**
     * Обработка платежа через TON
     */
    async processTonPayment() {
        try {
            console.log(`💎 Создание TON транзакции на ${this.currentAmount} TON`);
            
            // Проверяем готовность TON Connect
            if (!window.isTONConnectReady?.()) {
                throw new Error('TON Connect недоступен');
            }
            
            // Обрабатываем TON платеж
            const result = await window.processTONPayment?.(this.currentAmount);
            
            if (!result) {
                throw new Error('Ошибка обработки TON платежа');
            }
            
            return result;
            
        } catch (error) {
            console.error('❌ Ошибка TON платежа:', error);
            throw error;
        }
    }

    /**
     * Обработка результата инвойса Telegram
     */
    async handleTelegramInvoiceResult(status, transactionId) {
        try {
            if (status === 'paid') {
                console.log('✅ Telegram Stars платеж успешен');
                
                this.showSuccessNotification('Платеж успешен!');
                
                // Обновляем баланс
                await this.updateBalance();
                
                // Сбрасываем сумму
                this.setAmount(0);
                
            } else if (status === 'cancelled') {
                console.log('⚠️ Telegram Stars платеж отменен');
                this.showWarningNotification('Платеж отменен');
                
            } else if (status === 'failed') {
                console.error('❌ Telegram Stars платеж неудачен');
                this.showErrorNotification('Платеж не удался');
            }
            
        } catch (error) {
            console.error('❌ Ошибка обработки результата инвойса:', error);
            this.showErrorNotification('Ошибка обработки платежа');
        }
    }

    /**
     * Обработка успешного результата платежа
     */
    async handlePaymentResult(result) {
        console.log('✅ Платеж обработан успешно:', result);
        
        this.showSuccessNotification('Платеж успешен!');
        
        // Обновляем баланс
        await this.updateBalance();
        
        // Сбрасываем сумму
        this.setAmount(0);
    }

    /**
     * Обработка ошибки платежа
     */
    handlePaymentError(error) {
        let message = 'Ошибка обработки платежа';
        
        if (error.message.includes('User rejected') || error.message.includes('отменен')) {
            message = 'Платеж отменен пользователем';
        } else if (error.message.includes('insufficient funds') || error.message.includes('недостаточно')) {
            message = 'Недостаточно средств';
        } else if (error.message.includes('timeout') || error.message.includes('время')) {
            message = 'Превышено время ожидания';
        } else if (error.message.includes('network') || error.message.includes('сеть')) {
            message = 'Ошибка сети, попробуйте позже';
        }
        
        this.showErrorNotification(message);
    }

    // ===================================================================
    // МЕТОДЫ ОБНОВЛЕНИЯ ДАННЫХ
    // ===================================================================

    /**
     * Обновление баланса пользователя
     */
    async updateBalance() {
        try {
            if (!window.gameState?.currentUserId) {
                console.warn('⚠️ Пользователь не авторизован');
                return;
            }
            
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            const newBalance = user.balance_stars || 0;
            
            // Обновляем глобальное состояние
            window.gameState.updateBalance(newBalance);
            
            // Обновляем UI
            const balanceElement = document.querySelector(UI_SELECTORS.BALANCE);
            if (balanceElement) {
                balanceElement.textContent = newBalance.toLocaleString();
            }
            
            console.log(`💰 Баланс обновлен: ${newBalance} ⭐`);
            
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
        
        // Настраиваем обработчики платежных событий
        this.setupTelegramPaymentHandlers();
        
        // Готовность приложения
        tg.ready();
        
        console.log('✅ Telegram WebApp инициализирован для пополнения');
    }

    /**
     * Настройка обработчиков платежных событий Telegram
     */
    setupTelegramPaymentHandlers() {
        if (!window.Telegram?.WebApp) return;
        
        const tg = window.Telegram.WebApp;
        
        // Обработчик закрытия инвойса
        tg.onEvent('invoiceClosed', (eventData) => {
            console.log('Invoice closed:', eventData);
            
            if (eventData.status === 'paid') {
                this.handleTelegramInvoiceResult('paid', eventData.transactionId);
            } else if (eventData.status === 'cancelled') {
                this.handleTelegramInvoiceResult('cancelled', eventData.transactionId);
            } else if (eventData.status === 'failed') {
                this.handleTelegramInvoiceResult('failed', eventData.transactionId);
            }
        });
        
        console.log('✅ Telegram платежные обработчики настроены');
    }

    // ===================================================================
    // UI УТИЛИТЫ
    // ===================================================================

    showLoadingState() {
        const loadingOverlay = document.querySelector(UI_SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'flex';
        }
        
        const paymentButton = document.querySelector(UI_SELECTORS.PAYMENT_BUTTON);
        if (paymentButton) {
            paymentButton.disabled = true;
            paymentButton.textContent = 'Обработка...';
        }
    }

    hideLoadingState() {
        const loadingOverlay = document.querySelector(UI_SELECTORS.LOADING_OVERLAY);
        if (loadingOverlay) {
            loadingOverlay.style.display = 'none';
        }
        
        this.updatePaymentButton();
    }

    showSuccessNotification(message) {
        this.showNotification(message, 'success');
    }

    showErrorNotification(message) {
        this.showNotification(message, 'error');
    }

    showWarningNotification(message) {
        this.showNotification(message, 'warning');
    }

    showNotification(message, type = 'info') {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, type);
        } else {
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    handleInitializationError(error) {
        console.error('❌ Критическая ошибка инициализации пополнения:', error);
        
        const errorElement = document.createElement('div');
        errorElement.className = 'initialization-error';
        errorElement.innerHTML = `
            <div class="error-content">
                <h3>Ошибка загрузки</h3>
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

    /**
     * Получение статуса страницы
     */
    getStatus() {
        return {
            selectedMethod: this.selectedMethod,
            currentAmount: this.currentAmount,
            isProcessing: this.isProcessing,
            exchangeRates: this.exchangeRates
        };
    }
}

// ===================================================================
// ГЛОБАЛЬНЫЕ ФУНКЦИИ ДЛЯ СОВМЕСТИМОСТИ
// ===================================================================

/**
 * Обработка Stars платежа (глобальная функция)
 */
window.processStarsPayment = async function(starsAmount) {
    if (!window.balancePage) {
        throw new Error('Страница пополнения не инициализирована');
    }
    
    window.balancePage.setAmount(starsAmount);
    window.balancePage.selectPaymentMethod('stars');
    
    return await window.balancePage.processPayment();
};

/**
 * Обработка TON платежа (глобальная функция)
 */
window.processTonPayment = async function(tonAmount) {
    if (!window.balancePage) {
        throw new Error('Страница пополнения не инициализирована');
    }
    
    window.balancePage.setAmount(tonAmount);
    window.balancePage.selectPaymentMethod('ton');
    
    return await window.balancePage.processPayment();
};

/**
 * Обновление баланса из API (глобальная функция)
 */
window.updateBalanceFromAPI = async function() {
    if (window.balancePage) {
        return await window.balancePage.updateBalance();
    }
    
    // Fallback если страница не инициализирована
    try {
        if (window.updateUserBalanceWithAPI) {
            return await window.updateUserBalanceWithAPI();
        }
    } catch (error) {
        console.error('❌ Ошибка обновления баланса:', error);
    }
};

/**
 * Быстрое пополнение (глобальная функция)
 */
window.quickTopUp = function(amount, method = 'stars') {
    if (!window.balancePage) {
        console.error('❌ Страница пополнения не инициализирована');
        return;
    }
    
    window.balancePage.selectPaymentMethod(method);
    window.balancePage.setAmount(amount);
};

// ===================================================================
// ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    window.balancePage = new BalancePageManager();
});

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BalancePageManager;
}

console.log('✅ Balance.js загружен (только API режим)');