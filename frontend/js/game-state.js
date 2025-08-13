/**
 * Game State Manager - Production Version (API Only) - FIXED
 * frontend/js/game-state.js
 * Менеджер состояния игры только с API интеграцией - ИСПРАВЛЕННАЯ ВЕРСИЯ
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const GAME_STATE_CONFIG = {
    STORAGE_PREFIX: 'crazygift_',
    SYNC_INTERVAL: 30000, // 30 секунд
    MAX_RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000
};

const STATE_KEYS = {
    USER_ID: 'user_id',
    BALANCE: 'balance',
    LAST_SYNC: 'last_sync',
    SESSION_ID: 'session_id'
};

const SYNC_STATUS = {
    IDLE: 'idle',
    SYNCING: 'syncing',
    SUCCESS: 'success',
    ERROR: 'error'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС МЕНЕДЖЕРА СОСТОЯНИЯ ИГРЫ
// ===================================================================

class GameStateManager {
    constructor() {
        // Основные данные состояния
        this.currentUserId = null;
        this.balance = 0;
        this.isAuthenticated = false;
        this.sessionId = null;
        
        // Состояние синхронизации
        this.syncStatus = SYNC_STATUS.IDLE;
        this.lastSyncTime = null;
        this.syncInterval = null;
        this.retryCount = 0;
        
        // Флаги инициализации
        this.initialized = false;
        this.isOnline = navigator.onLine;
        
        // Кэш данных пользователя
        this.userCache = {};
        
        // Настраиваем мониторинг сети
        this.setupNetworkMonitoring();
    }

    /**
     * Инициализация менеджера состояния
     */
    async init() {
        if (this.initialized) {
            console.log('⚠️ GameState уже инициализирован');
            return;
        }
        
        console.log('🎮 Инициализация состояния игры...');
        
        try {
            // Генерируем ID сессии
            this.sessionId = this.generateSessionId();
            
            // Загружаем сохраненное состояние
            this.loadSavedState();
            
            // Ждем готовности API
            await this.waitForAPIClient();
            
            // Синхронизируемся с сервером (опционально)
            try {
                await this.syncWithServer();
            } catch (error) {
                console.warn('⚠️ Первоначальная синхронизация не удалась, продолжаем без неё:', error.message);
            }
            
            // Запускаем периодическую синхронизацию
            this.startPeriodicSync();
            
            // Настраиваем обработчики событий
            this.setupEventHandlers();
            
            this.initialized = true;
            console.log('✅ Состояние игры инициализировано');
            
            // Отправляем событие готовности
            this.dispatchEvent('gameStateReady', {
                userId: this.currentUserId,
                balance: this.balance,
                isAuthenticated: this.isAuthenticated
            });
            
        } catch (error) {
            console.error('❌ Ошибка инициализации состояния игры:', error);
            // Не выбрасываем ошибку, чтобы не блокировать приложение
            this.initialized = true; // Помечаем как инициализированный даже при ошибке
        }
    }

    /**
     * Ожидание готовности API клиента
     */
    async waitForAPIClient() {
        let attempts = 0;
        const maxAttempts = 100; // 10 секунд
        
        while (!window.apiClient && attempts < maxAttempts) {
            await this.delay(100);
            attempts++;
        }
        
        if (!window.apiClient) {
            console.warn('⚠️ API клиент недоступен, продолжаем без него');
            return false;
        }
        
        console.log('✅ API клиент найден для GameState');
        return true;
    }

    /**
     * Загрузка сохраненного состояния
     */
    loadSavedState() {
        try {
            // Загружаем базовые данные из localStorage
            const savedUserId = localStorage.getItem(this.getStorageKey(STATE_KEYS.USER_ID));
            const savedBalance = localStorage.getItem(this.getStorageKey(STATE_KEYS.BALANCE));
            const savedLastSync = localStorage.getItem(this.getStorageKey(STATE_KEYS.LAST_SYNC));
            
            if (savedUserId) {
                this.currentUserId = parseInt(savedUserId, 10);
                this.isAuthenticated = true;
                console.log('📱 Загружен сохраненный User ID:', this.currentUserId);
            }
            
            if (savedBalance) {
                this.balance = parseInt(savedBalance, 10) || 0;
                console.log('💰 Загружен сохраненный баланс:', this.balance);
            }
            
            if (savedLastSync) {
                this.lastSyncTime = new Date(savedLastSync);
                console.log('🔄 Последняя синхронизация:', this.lastSyncTime);
            }
            
        } catch (error) {
            console.error('❌ Ошибка загрузки сохраненного состояния:', error);
            // Не сбрасываем состояние при ошибке загрузки
        }
    }

    /**
     * Сохранение состояния в localStorage
     */
    saveState() {
        try {
            if (this.currentUserId) {
                localStorage.setItem(
                    this.getStorageKey(STATE_KEYS.USER_ID), 
                    this.currentUserId.toString()
                );
            }
            
            localStorage.setItem(
                this.getStorageKey(STATE_KEYS.BALANCE), 
                this.balance.toString()
            );
            
            if (this.lastSyncTime) {
                localStorage.setItem(
                    this.getStorageKey(STATE_KEYS.LAST_SYNC), 
                    this.lastSyncTime.toISOString()
                );
            }
            
            if (this.sessionId) {
                localStorage.setItem(
                    this.getStorageKey(STATE_KEYS.SESSION_ID), 
                    this.sessionId
                );
            }
            
        } catch (error) {
            console.error('❌ Ошибка сохранения состояния:', error);
        }
    }

    /**
     * Синхронизация с сервером
     */
    async syncWithServer() {
        if (this.syncStatus === SYNC_STATUS.SYNCING) {
            console.log('⚠️ Синхронизация уже выполняется');
            return;
        }
        
        // Проверяем доступность API
        if (!window.apiClient) {
            console.warn('⚠️ API клиент недоступен для синхронизации');
            return;
        }
        
        this.syncStatus = SYNC_STATUS.SYNCING;
        
        try {
            console.log('🔄 Синхронизация с сервером...');
            
            // Проверяем доступность API сервера
            const isAvailable = await window.apiClient.checkAvailability();
            if (!isAvailable) {
                throw new Error('API сервер недоступен');
            }
            
            // Если пользователь не авторизован, пытаемся авторизоваться
            if (!this.isAuthenticated || !this.currentUserId) {
                try {
                    await this.authenticateUser();
                } catch (authError) {
                    console.warn('⚠️ Авторизация не удалась, продолжаем без неё:', authError.message);
                    // Не выбрасываем ошибку, продолжаем работу
                }
            }
            
            // Синхронизируем данные пользователя (если авторизованы)
            if (this.isAuthenticated && this.currentUserId) {
                await this.syncUserData();
            }
            
            // Обновляем время синхронизации
            this.lastSyncTime = new Date();
            this.syncStatus = SYNC_STATUS.SUCCESS;
            this.retryCount = 0;
            
            // Сохраняем состояние
            this.saveState();
            
            console.log('✅ Синхронизация завершена успешно');
            
            // Отправляем событие успешной синхронизации
            this.dispatchEvent('syncSuccess', {
                timestamp: this.lastSyncTime,
                userId: this.currentUserId,
                balance: this.balance
            });
            
        } catch (error) {
            console.error('❌ Ошибка синхронизации:', error);
            this.syncStatus = SYNC_STATUS.ERROR;
            this.retryCount++;
            
            // Отправляем событие ошибки синхронизации
            this.dispatchEvent('syncError', {
                error: error.message,
                retryCount: this.retryCount
            });
            
            // Планируем повторную попытку только если есть API
            if (window.apiClient) {
                this.scheduleRetrySync();
            }
            
            throw error;
        }
    }

    /**
     * Аутентификация пользователя
     */
    async authenticateUser() {
        try {
            console.log('🔐 Аутентификация пользователя...');
            
            if (!window.apiClient) {
                throw new Error('API клиент недоступен');
            }
            
            const user = await window.apiClient.authenticate();
            
            if (!user || !user.id) {
                throw new Error('Некорректные данные пользователя');
            }
            
            // Обновляем состояние
            this.setCurrentUser(user);
            this.updateBalance(user.balance_stars || 0);
            this.setAuthenticated(true);
            
            console.log('✅ Пользователь аутентифицирован:', user.first_name);
            
        } catch (error) {
            console.error('❌ Ошибка аутентификации пользователя:', error);
            this.setAuthenticated(false);
            throw error;
        }
    }

    /**
     * Синхронизация данных пользователя
     */
    async syncUserData() {
        try {
            if (!this.currentUserId) {
                throw new Error('Пользователь не установлен');
            }
            
            if (!window.apiClient) {
                throw new Error('API клиент недоступен');
            }
            
            // Получаем актуальные данные пользователя
            const user = await window.apiClient.getUser(this.currentUserId);
            
            // Обновляем кэш пользователя
            this.userCache = { ...this.userCache, ...user };
            
            // Обновляем баланс если он изменился
            const newBalance = user.balance_stars || 0;
            if (newBalance !== this.balance) {
                const oldBalance = this.balance;
                this.updateBalance(newBalance);
                console.log(`💰 Баланс обновлен: ${oldBalance} → ${newBalance}`);
            }
            
        } catch (error) {
            console.error('❌ Ошибка синхронизации данных пользователя:', error);
            throw error;
        }
    }

    /**
     * Планирование повторной синхронизации
     */
    scheduleRetrySync() {
        if (this.retryCount >= GAME_STATE_CONFIG.MAX_RETRY_ATTEMPTS) {
            console.error('❌ Превышено максимальное количество попыток синхронизации');
            return;
        }
        
        const delay = GAME_STATE_CONFIG.RETRY_DELAY * Math.pow(2, this.retryCount - 1);
        
        console.log(`🔄 Планируем повторную синхронизацию через ${delay}ms (попытка ${this.retryCount})`);
        
        setTimeout(() => {
            this.syncWithServer().catch(error => {
                console.warn('⚠️ Повторная синхронизация не удалась:', error.message);
            });
        }, delay);
    }

    /**
     * Запуск периодической синхронизации
     */
    startPeriodicSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }
        
        this.syncInterval = setInterval(() => {
            if (this.isOnline && this.isAuthenticated && window.apiClient) {
                this.syncWithServer().catch(error => {
                    console.warn('⚠️ Ошибка периодической синхронизации:', error.message);
                });
            }
        }, GAME_STATE_CONFIG.SYNC_INTERVAL);
        
        console.log('⏰ Периодическая синхронизация запущена');
    }

    /**
     * Остановка периодической синхронизации
     */
    stopPeriodicSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
            console.log('⏰ Периодическая синхронизация остановлена');
        }
    }

    // ===================================================================
    // МЕТОДЫ УПРАВЛЕНИЯ СОСТОЯНИЕМ
    // ===================================================================

    /**
     * Установка текущего пользователя
     */
    setCurrentUser(user) {
        if (!user || !user.id) {
            console.error('❌ Некорректные данные пользователя:', user);
            return;
        }
        
        const oldUserId = this.currentUserId;
        this.currentUserId = user.id;
        this.userCache = { ...this.userCache, ...user };
        
        // Сохраняем состояние
        this.saveState();
        
        // Отправляем событие изменения пользователя
        if (oldUserId !== this.currentUserId) {
            this.dispatchEvent('userChanged', {
                oldUserId,
                newUserId: this.currentUserId,
                user: user
            });
        }
        
        console.log('👤 Установлен текущий пользователь:', this.currentUserId);
    }

    /**
     * Обновление баланса
     */
    updateBalance(newBalance) {
        const oldBalance = this.balance;
        this.balance = Math.max(0, parseInt(newBalance, 10) || 0);
        
        // Сохраняем состояние
        this.saveState();
        
        // Отправляем событие изменения баланса
        if (oldBalance !== this.balance) {
            this.dispatchEvent('balanceChanged', {
                oldBalance,
                newBalance: this.balance,
                difference: this.balance - oldBalance
            });
            
            // Обновляем UI баланса во всех элементах
            this.updateBalanceUI();
        }
        
        console.log(`💰 Баланс обновлен: ${oldBalance} → ${this.balance}`);
    }

    /**
     * Установка статуса аутентификации
     */
    setAuthenticated(isAuthenticated) {
        const oldStatus = this.isAuthenticated;
        this.isAuthenticated = !!isAuthenticated;
        
        if (oldStatus !== this.isAuthenticated) {
            this.dispatchEvent('authStatusChanged', {
                isAuthenticated: this.isAuthenticated,
                userId: this.currentUserId
            });
        }
        
        console.log('🔐 Статус аутентификации:', this.isAuthenticated);
    }

    /**
     * Сброс состояния
     */
    resetState() {
        console.log('🔄 Сброс состояния игры...');
        
        this.currentUserId = null;
        this.balance = 0;
        this.isAuthenticated = false;
        this.userCache = {};
        this.lastSyncTime = null;
        this.retryCount = 0;
        this.syncStatus = SYNC_STATUS.IDLE;
        
        // Очищаем localStorage
        this.clearSavedState();
        
        // Отправляем событие сброса
        this.dispatchEvent('stateReset', {});
        
        console.log('✅ Состояние игры сброшено');
    }

    /**
     * Очистка сохраненного состояния
     */
    clearSavedState() {
        try {
            Object.values(STATE_KEYS).forEach(key => {
                localStorage.removeItem(this.getStorageKey(key));
            });
        } catch (error) {
            console.error('❌ Ошибка очистки сохраненного состояния:', error);
        }
    }

    // ===================================================================
    // ГЕТТЕРЫ И УТИЛИТЫ
    // ===================================================================

    /**
     * Получение текущего баланса
     */
    getBalance() {
        return this.balance;
    }

    /**
     * Получение ID текущего пользователя
     */
    getCurrentUserId() {
        return this.currentUserId;
    }

    /**
     * Получение данных пользователя из кэша
     */
    getCurrentUser() {
        return this.userCache;
    }

    /**
     * Проверка аутентификации
     */
    isUserAuthenticated() {
        return this.isAuthenticated && !!this.currentUserId;
    }

    /**
     * Проверка достаточности средств
     */
    canAfford(amount) {
        return this.balance >= amount;
    }

    /**
     * Получение статуса синхронизации
     */
    getSyncStatus() {
        return {
            status: this.syncStatus,
            lastSyncTime: this.lastSyncTime,
            retryCount: this.retryCount,
            isOnline: this.isOnline
        };
    }

    /**
     * Получение полного состояния
     */
    getState() {
        return {
            currentUserId: this.currentUserId,
            balance: this.balance,
            isAuthenticated: this.isAuthenticated,
            sessionId: this.sessionId,
            syncStatus: this.getSyncStatus(),
            userCache: this.userCache,
            initialized: this.initialized
        };
    }

    // ===================================================================
    // ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // ===================================================================

    /**
     * Генерация ID сессии
     */
    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Получение ключа для localStorage
     */
    getStorageKey(key) {
        return GAME_STATE_CONFIG.STORAGE_PREFIX + key;
    }

    /**
     * Задержка выполнения
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Отправка события
     */
    dispatchEvent(eventName, detail) {
        try {
            const event = new CustomEvent(`gameState:${eventName}`, { detail });
            window.dispatchEvent(event);
            console.log(`📡 Событие отправлено: ${eventName}`, detail);
        } catch (error) {
            console.error('❌ Ошибка отправки события:', error);
        }
    }

    /**
     * Обновление UI баланса
     */
    updateBalanceUI() {
        try {
            const balanceElements = document.querySelectorAll('#balance, .balance-amount, .user-balance');
            balanceElements.forEach(element => {
                element.textContent = this.balance.toLocaleString();
            });
        } catch (error) {
            console.error('❌ Ошибка обновления UI баланса:', error);
        }
    }

    /**
     * Настройка мониторинга сети
     */
    setupNetworkMonitoring() {
        try {
            window.addEventListener('online', () => {
                console.log('🌐 Сеть восстановлена');
                this.isOnline = true;
                
                // Синхронизируемся при восстановлении сети
                if (this.initialized && this.isAuthenticated && window.apiClient) {
                    this.syncWithServer().catch(error => {
                        console.warn('⚠️ Ошибка синхронизации при восстановлении сети:', error.message);
                    });
                }
            });
            
            window.addEventListener('offline', () => {
                console.log('🔌 Сеть потеряна');
                this.isOnline = false;
            });
        } catch (error) {
            console.error('❌ Ошибка настройки мониторинга сети:', error);
        }
    }

    /**
     * Настройка обработчиков событий
     */
    setupEventHandlers() {
        try {
            // Сохранение состояния при выгрузке страницы
            window.addEventListener('beforeunload', () => {
                this.saveState();
            });
            
            // Периодическое сохранение состояния
            setInterval(() => {
                this.saveState();
            }, 10000); // Каждые 10 секунд
            
            console.log('✅ Обработчики событий GameState настроены');
        } catch (error) {
            console.error('❌ Ошибка настройки обработчиков событий:', error);
        }
    }

    /**
     * Принудительная синхронизация
     */
    async forceSync() {
        console.log('🔄 Принудительная синхронизация...');
        
        this.syncStatus = SYNC_STATUS.IDLE; // Сбрасываем статус
        
        try {
            await this.syncWithServer();
            return true;
        } catch (error) {
            console.error('❌ Ошибка принудительной синхронизации:', error);
            return false;
        }
    }

    /**
     * Очистка ресурсов
     */
    cleanup() {
        this.stopPeriodicSync();
        this.saveState();
        this.initialized = false;
        console.log('🧹 GameState очищен');
    }
}

// ===================================================================
// ГЛОБАЛЬНАЯ ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр состояния игры
window.gameState = new GameStateManager();

// Автоматическая инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', async () => {
    try {
        console.log('🚀 Запуск инициализации GameState...');
        
        // Небольшая задержка для загрузки других компонентов
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Инициализируем состояние игры
        await window.gameState.init();
        
    } catch (error) {
        console.error('❌ Ошибка запуска GameState:', error);
        // Не блокируем приложение при ошибке инициализации
    }
});

// Очистка при выгрузке страницы
window.addEventListener('beforeunload', () => {
    if (window.gameState) {
        window.gameState.cleanup();
    }
});

// ===================================================================
// ГЛОБАЛЬНЫЕ ФУНКЦИИ ДЛЯ СОВМЕСТИМОСТИ
// ===================================================================

/**
 * Обновление баланса (глобальная функция)
 */
window.updateBalance = function(newBalance) {
    if (window.gameState) {
        window.gameState.updateBalance(newBalance);
    }
};

/**
 * Получение баланса (глобальная функция)
 */
window.getBalance = function() {
    return window.gameState ? window.gameState.getBalance() : 0;
};

/**
 * Получение ID пользователя (глобальная функция)
 */
window.getCurrentUserId = function() {
    return window.gameState ? window.gameState.getCurrentUserId() : null;
};

/**
 * Проверка аутентификации (глобальная функция)
 */
window.isAuthenticated = function() {
    return window.gameState ? window.gameState.isUserAuthenticated() : false;
};

/**
 * Проверка достаточности средств (глобальная функция)
 */
window.canAfford = function(amount) {
    return window.gameState ? window.gameState.canAfford(amount) : false;
};

/**
 * Принудительная синхронизация (глобальная функция)
 */
window.forceSync = async function() {
    if (window.gameState) {
        return await window.gameState.forceSync();
    }
    return false;
};

/**
 * Получение состояния игры (глобальная функция)
 */
window.getGameState = function() {
    return window.gameState ? window.gameState.getState() : {};
};

/**
 * Сброс состояния игры (глобальная функция)
 */
window.resetGameState = function() {
    if (window.gameState) {
        window.gameState.resetState();
    }
};

// ===================================================================
// ЭКСПОРТ ДЛЯ МОДУЛЬНОЙ СИСТЕМЫ
// ===================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        GameStateManager,
        GAME_STATE_CONFIG,
        STATE_KEYS,
        SYNC_STATUS
    };
}

console.log('✅ Game State загружен (только API режим - ИСПРАВЛЕНО)');