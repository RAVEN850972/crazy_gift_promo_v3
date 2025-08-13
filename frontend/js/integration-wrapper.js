/**
 * Integration Wrapper - Production Version (API Only)
 * frontend/js/integration-wrapper.js
 * Обертки для API операций без fallback на демо режим
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const INTEGRATION_CONFIG = {
    MAX_RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000,
    TIMEOUT: 30000,
    ERROR_COOLDOWN: 5000
};

const ERROR_TYPES = {
    NETWORK: 'network_error',
    SERVER: 'server_error',
    AUTH: 'auth_error',
    VALIDATION: 'validation_error',
    UNKNOWN: 'unknown_error'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС ИНТЕГРАЦИОННОГО ОБЕРТЫВАНИЯ
// ===================================================================

class IntegrationWrapper {
    constructor() {
        this.errorCounts = new Map();
        this.lastErrorTime = new Map();
        this.isOnline = navigator.onLine;
        
        this.setupNetworkMonitoring();
    }

    /**
     * Мониторинг состояния сети
     */
    setupNetworkMonitoring() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            console.log('🌐 Сеть восстановлена');
            this.clearErrorCounts();
        });
        
        window.addEventListener('offline', () => {
            this.isOnline = false;
            console.log('🔌 Соединение потеряно');
        });
    }

    /**
     * Универсальная обертка для API операций с обработкой ошибок
     */
    async executeAPIOperation(operationName, apiOperation, options = {}) {
        const {
            retryAttempts = INTEGRATION_CONFIG.MAX_RETRY_ATTEMPTS,
            requireAuth = true,
            validateResult = null,
            onError = null
        } = options;
        
        // Проверяем состояние сети
        if (!this.isOnline) {
            throw new Error('Нет соединения с интернетом');
        }
        
        // Проверяем авторизацию если требуется
        if (requireAuth && !this.isUserAuthenticated()) {
            throw new Error('Требуется авторизация пользователя');
        }
        
        // Проверяем cooldown для операции
        if (this.isOperationInCooldown(operationName)) {
            throw new Error('Операция временно недоступна, попробуйте позже');
        }
        
        let lastError = null;
        
        for (let attempt = 1; attempt <= retryAttempts; attempt++) {
            try {
                console.log(`🔄 Выполнение операции "${operationName}" (попытка ${attempt}/${retryAttempts})`);
                
                // Выполняем API операцию
                const result = await Promise.race([
                    apiOperation(),
                    this.createTimeoutPromise(INTEGRATION_CONFIG.TIMEOUT)
                ]);
                
                // Валидируем результат если требуется
                if (validateResult && !validateResult(result)) {
                    throw new Error('Некорректный ответ от сервера');
                }
                
                // Сбрасываем счетчик ошибок при успехе
                this.clearErrorCount(operationName);
                
                console.log(`✅ Операция "${operationName}" выполнена успешно`);
                return result;
                
            } catch (error) {
                lastError = error;
                const errorType = this.classifyError(error);
                
                console.error(`❌ Ошибка операции "${operationName}" (попытка ${attempt}):`, error.message);
                
                // Увеличиваем счетчик ошибок
                this.incrementErrorCount(operationName);
                
                // Обрабатываем специфичные типы ошибок
                if (await this.handleSpecificError(error, errorType, operationName)) {
                    continue; // Повторяем операцию
                }
                
                // Если это последняя попытка или критическая ошибка, прерываем
                if (attempt === retryAttempts || this.isCriticalError(errorType)) {
                    break;
                }
                
                // Ждем перед повтором с экспоненциальной задержкой
                const delay = INTEGRATION_CONFIG.RETRY_DELAY * Math.pow(2, attempt - 1);
                await this.delay(delay);
            }
        }
        
        // Обрабатываем финальную ошибку
        const finalError = this.createEnhancedError(lastError, operationName);
        
        if (onError) {
            onError(finalError);
        }
        
        throw finalError;
    }

    /**
     * Создание Promise с таймаутом
     */
    createTimeoutPromise(timeout) {
        return new Promise((_, reject) => {
            setTimeout(() => {
                reject(new Error(`Операция превысила лимит времени (${timeout}ms)`));
            }, timeout);
        });
    }

    /**
     * Классификация ошибки
     */
    classifyError(error) {
        const message = error.message.toLowerCase();
        
        if (message.includes('network') || message.includes('fetch')) {
            return ERROR_TYPES.NETWORK;
        }
        
        if (message.includes('unauthorized') || message.includes('авторизация')) {
            return ERROR_TYPES.AUTH;
        }
        
        if (message.includes('validation') || message.includes('неверный')) {
            return ERROR_TYPES.VALIDATION;
        }
        
        if (message.includes('server') || message.includes('500')) {
            return ERROR_TYPES.SERVER;
        }
        
        return ERROR_TYPES.UNKNOWN;
    }

    /**
     * Обработка специфичных ошибок
     */
    async handleSpecificError(error, errorType, operationName) {
        switch (errorType) {
            case ERROR_TYPES.AUTH:
                // Пытаемся переавторизоваться
                return await this.handleAuthError();
                
            case ERROR_TYPES.NETWORK:
                // Ждем восстановления сети
                return await this.waitForNetworkRecovery();
                
            case ERROR_TYPES.SERVER:
                // Проверяем статус сервера
                return await this.checkServerStatus();
                
            default:
                return false; // Не можем обработать
        }
    }

    /**
     * Обработка ошибки авторизации
     */
    async handleAuthError() {
        try {
            console.log('🔐 Попытка переавторизации...');
            
            if (window.apiClient) {
                await window.apiClient.authenticate();
                console.log('✅ Переавторизация успешна');
                return true;
            }
            
        } catch (error) {
            console.error('❌ Ошибка переавторизации:', error);
        }
        
        return false;
    }

    /**
     * Ожидание восстановления сети
     */
    async waitForNetworkRecovery(maxWait = 10000) {
        if (this.isOnline) return true;
        
        console.log('🔌 Ожидание восстановления сети...');
        
        return new Promise((resolve) => {
            const timeout = setTimeout(() => resolve(false), maxWait);
            
            const handleOnline = () => {
                clearTimeout(timeout);
                window.removeEventListener('online', handleOnline);
                resolve(true);
            };
            
            window.addEventListener('online', handleOnline);
        });
    }

    /**
     * Проверка статуса сервера
     */
    async checkServerStatus() {
        try {
            if (window.apiClient) {
                const isAvailable = await window.apiClient.checkAvailability();
                return isAvailable;
            }
        } catch (error) {
            console.error('❌ Сервер недоступен:', error);
        }
        
        return false;
    }

    /**
     * Проверка критичности ошибки
     */
    isCriticalError(errorType) {
        return errorType === ERROR_TYPES.VALIDATION;
    }

    /**
     * Создание расширенной ошибки с контекстом
     */
    createEnhancedError(originalError, operationName) {
        const enhancedError = new Error(
            `Операция "${operationName}" не удалась: ${originalError.message}`
        );
        
        enhancedError.originalError = originalError;
        enhancedError.operationName = operationName;
        enhancedError.timestamp = new Date().toISOString();
        enhancedError.errorCount = this.getErrorCount(operationName);
        
        return enhancedError;
    }

    // ===================================================================
    // МЕТОДЫ УПРАВЛЕНИЯ ОШИБКАМИ
    // ===================================================================

    /**
     * Увеличение счетчика ошибок
     */
    incrementErrorCount(operationName) {
        const currentCount = this.errorCounts.get(operationName) || 0;
        this.errorCounts.set(operationName, currentCount + 1);
        this.lastErrorTime.set(operationName, Date.now());
    }

    /**
     * Получение счетчика ошибок
     */
    getErrorCount(operationName) {
        return this.errorCounts.get(operationName) || 0;
    }

    /**
     * Сброс счетчика ошибок
     */
    clearErrorCount(operationName) {
        this.errorCounts.delete(operationName);
        this.lastErrorTime.delete(operationName);
    }

    /**
     * Сброс всех счетчиков ошибок
     */
    clearErrorCounts() {
        this.errorCounts.clear();
        this.lastErrorTime.clear();
    }

    /**
     * Проверка cooldown для операции
     */
    isOperationInCooldown(operationName) {
        const lastError = this.lastErrorTime.get(operationName);
        if (!lastError) return false;
        
        const errorCount = this.getErrorCount(operationName);
        if (errorCount < 3) return false;
        
        const cooldownTime = INTEGRATION_CONFIG.ERROR_COOLDOWN * Math.pow(2, errorCount - 3);
        return (Date.now() - lastError) < cooldownTime;
    }

    // ===================================================================
    // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // ===================================================================

    /**
     * Проверка авторизации пользователя
     */
    isUserAuthenticated() {
        return window.apiClient?.isAuthenticated() && window.gameState?.currentUserId;
    }

    /**
     * Задержка выполнения
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Получение статистики ошибок
     */
    getErrorStatistics() {
        const stats = {};
        
        for (const [operation, count] of this.errorCounts.entries()) {
            stats[operation] = {
                errorCount: count,
                lastErrorTime: this.lastErrorTime.get(operation),
                inCooldown: this.isOperationInCooldown(operation)
            };
        }
        
        return stats;
    }
}

// ===================================================================
// ГОТОВЫЕ ОБЕРТКИ ДЛЯ API ОПЕРАЦИЙ
// ===================================================================

const integrationWrapper = new IntegrationWrapper();

/**
 * Обертка для загрузки кейсов
 */
async function loadCasesWithAPI() {
    return await integrationWrapper.executeAPIOperation(
        'loadCases',
        async () => {
            const response = await window.apiClient.getCases();
            return response.cases || response || [];
        },
        {
            validateResult: (result) => Array.isArray(result),
            onError: (error) => {
                console.error('❌ Критическая ошибка загрузки кейсов:', error);
                window.showNotification?.('Не удалось загрузить кейсы', 'error');
            }
        }
    );
}

/**
 * Обертка для открытия кейса
 */
async function openCaseWithAPI(caseId) {
    return await integrationWrapper.executeAPIOperation(
        'openCase',
        async () => {
            const userId = window.gameState?.currentUserId;
            if (!userId) {
                throw new Error('Пользователь не авторизован');
            }
            
            return await window.apiClient.openCase(caseId, userId);
        },
        {
            validateResult: (result) => result && typeof result === 'object' && result.item,
            onError: (error) => {
                console.error('❌ Ошибка открытия кейса:', error);
                window.showNotification?.('Не удалось открыть кейс', 'error');
            }
        }
    );
}

/**
 * Обертка для загрузки инвентаря
 */
async function loadInventoryWithAPI() {
    return await integrationWrapper.executeAPIOperation(
        'loadInventory',
        async () => {
            const userId = window.gameState?.currentUserId;
            if (!userId) {
                throw new Error('Пользователь не авторизован');
            }
            
            return await window.apiClient.getInventory(userId);
        },
        {
            validateResult: (result) => result && typeof result === 'object',
            onError: (error) => {
                console.error('❌ Ошибка загрузки инвентаря:', error);
                window.showNotification?.('Не удалось загрузить инвентарь', 'error');
            }
        }
    );
}

/**
 * Обертка для продажи предмета
 */
async function sellItemWithAPI(itemId) {
    return await integrationWrapper.executeAPIOperation(
        'sellItem',
        async () => {
            const userId = window.gameState?.currentUserId;
            if (!userId) {
                throw new Error('Пользователь не авторизован');
            }
            
            return await window.apiClient.sellItem(itemId, userId);
        },
        {
            validateResult: (result) => result && result.success,
            onError: (error) => {
                console.error('❌ Ошибка продажи предмета:', error);
                window.showNotification?.('Не удалось продать предмет', 'error');
            }
        }
    );
}

/**
 * Обертка для создания Stars платежа
 */
async function createStarsPaymentWithAPI(starsAmount) {
    return await integrationWrapper.executeAPIOperation(
        'createStarsPayment',
        async () => {
            const userId = window.gameState?.currentUserId;
            if (!userId) {
                throw new Error('Пользователь не авторизован');
            }
            
            return await window.apiClient.createStarsInvoice(userId, starsAmount);
        },
        {
            validateResult: (result) => result && (result.invoice_link || result.success),
            onError: (error) => {
                console.error('❌ Ошибка создания Stars платежа:', error);
                window.showNotification?.('Не удалось создать платеж', 'error');
            }
        }
    );
}

/**
 * Обертка для создания TON депозита
 */
async function createTonDepositWithAPI(tonAmount) {
    return await integrationWrapper.executeAPIOperation(
        'createTonDeposit',
        async () => {
            const userId = window.gameState?.currentUserId;
            if (!userId) {
                throw new Error('Пользователь не авторизован');
            }
            
            return await window.apiClient.createTonDeposit(userId, tonAmount);
        },
        {
            validateResult: (result) => result && (result.ton_transaction || result.wallet_address),
            onError: (error) => {
                console.error('❌ Ошибка создания TON депозита:', error);
                window.showNotification?.('Не удалось создать TON депозит', 'error');
            }
        }
    );
}

/**
 * Обертка для обновления баланса пользователя
 */
async function updateUserBalanceWithAPI() {
    return await integrationWrapper.executeAPIOperation(
        'updateUserBalance',
        async () => {
            const userId = window.gameState?.currentUserId;
            if (!userId) {
                throw new Error('Пользователь не авторизован');
            }
            
            const user = await window.apiClient.getUser(userId);
            const newBalance = user.balance_stars || 0;
            
            // Обновляем глобальное состояние
            window.gameState?.updateBalance(newBalance);
            
            return { balance: newBalance, user };
        },
        {
            requireAuth: true,
            retryAttempts: 2, // Меньше попыток для частых операций
            onError: (error) => {
                console.error('❌ Ошибка обновления баланса:', error);
                // Не показываем уведомление - это фоновая операция
            }
        }
    );
}

// ===================================================================
// ГЛОБАЛЬНЫЕ ЭКСПОРТЫ
// ===================================================================

// Экспортируем основные функции для использования в других модулях
window.integrationWrapper = integrationWrapper;
window.loadCasesWithAPI = loadCasesWithAPI;
window.openCaseWithAPI = openCaseWithAPI;
window.loadInventoryWithAPI = loadInventoryWithAPI;
window.sellItemWithAPI = sellItemWithAPI;
window.createStarsPaymentWithAPI = createStarsPaymentWithAPI;
window.createTonDepositWithAPI = createTonDepositWithAPI;
window.updateUserBalanceWithAPI = updateUserBalanceWithAPI;

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        IntegrationWrapper,
        integrationWrapper,
        loadCasesWithAPI,
        openCaseWithAPI,
        loadInventoryWithAPI,
        sellItemWithAPI,
        createStarsPaymentWithAPI,
        createTonDepositWithAPI,
        updateUserBalanceWithAPI
    };
}

console.log('✅ Integration Wrapper загружен (только API режим)');