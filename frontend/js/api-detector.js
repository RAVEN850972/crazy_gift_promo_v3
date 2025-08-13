/**
 * API Detector - Production Version (API Only) - FIXED
 * frontend/js/api-detector.js
 * Детектор и инициализатор API соединения без демо режима - ИСПРАВЛЕННАЯ ВЕРСИЯ
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const DETECTOR_CONFIG = {
    INITIAL_CHECK_TIMEOUT: 5000,
    RETRY_INTERVAL: 10000,
    MAX_RETRY_ATTEMPTS: 5,
    CONNECTION_MONITOR_INTERVAL: 30000,
    HEALTH_CHECK_INTERVAL: 60000
};

const CONNECTION_STATUS = {
    CHECKING: 'checking',
    CONNECTED: 'connected',
    DISCONNECTED: 'disconnected',
    ERROR: 'error',
    AUTHENTICATING: 'authenticating',
    PARTIAL: 'partial' // API доступен, но авторизация не удалась
};

// ===================================================================
// ОСНОВНОЙ КЛАСС ДЕТЕКТОРА API
// ===================================================================

class APIDetector {
    constructor() {
        this.status = CONNECTION_STATUS.CHECKING;
        this.retryCount = 0;
        this.connectionMonitorInterval = null;
        this.healthCheckInterval = null;
        this.lastSuccessfulConnection = null;
        this.isInitialized = false;
        this.authenticationFailed = false;
        
        // Привязываем методы к контексту
        this.init = this.init.bind(this);
        this.checkConnection = this.checkConnection.bind(this);
        this.authenticate = this.authenticate.bind(this);
    }

    /**
     * Инициализация детектора API
     */
    async init() {
        if (this.isInitialized) {
            console.log('⚠️ API детектор уже инициализирован');
            return;
        }
        
        console.log('🔍 Инициализация API детектора...');
        
        try {
            // Показываем статус проверки
            this.updateConnectionStatus(CONNECTION_STATUS.CHECKING);
            
            // Ждем готовности API клиента
            await this.waitForAPIClient();
            
            // Проверяем соединение
            await this.checkConnection();
            
            // Пытаемся авторизоваться
            await this.authenticate();
            
            // Запускаем мониторинг только если всё успешно
            if (this.status === CONNECTION_STATUS.CONNECTED) {
                this.startConnectionMonitoring();
                this.startHealthCheck();
            }
            
            this.isInitialized = true;
            console.log('✅ API детектор инициализирован');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации API детектора:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Ожидание готовности API клиента
     */
    async waitForAPIClient() {
        let attempts = 0;
        const maxAttempts = 50; // 5 секунд
        
        while (!window.apiClient && attempts < maxAttempts) {
            await this.delay(100);
            attempts++;
        }
        
        if (!window.apiClient) {
            throw new Error('API клиент не найден');
        }
        
        console.log('✅ API клиент найден');
    }

    /**
     * Проверка соединения с API
     */
    async checkConnection() {
        console.log('🔗 Проверка соединения с API...');
        
        try {
            const isAvailable = await window.apiClient.checkAvailability();
            
            if (isAvailable) {
                this.lastSuccessfulConnection = Date.now();
                this.retryCount = 0;
                
                console.log('✅ API сервер доступен');
                return true;
            } else {
                throw new Error('API сервер недоступен');
            }
            
        } catch (error) {
            console.error('❌ Ошибка соединения с API:', error);
            this.updateConnectionStatus(CONNECTION_STATUS.DISCONNECTED);
            throw error;
        }
    }

    /**
     * Аутентификация пользователя
     */
    async authenticate() {
        console.log('🔐 Аутентификация пользователя...');
        
        try {
            this.updateConnectionStatus(CONNECTION_STATUS.AUTHENTICATING);
            
            // Выполняем аутентификацию
            const user = await window.apiClient.authenticate();
            
            if (!user || !user.id) {
                throw new Error('Некорректные данные пользователя');
            }
            
            // Инициализируем глобальное состояние игры
            if (window.gameState) {
                window.gameState.setCurrentUser(user);
                window.gameState.updateBalance(user.balance_stars || 0);
                window.gameState.setAuthenticated(true);
            }
            
            this.updateConnectionStatus(CONNECTION_STATUS.CONNECTED);
            this.authenticationFailed = false;
            
            console.log('✅ Пользователь аутентифицирован:', user.first_name);
            console.log('🆔 User ID:', user.id);
            console.log('💰 Баланс:', user.balance_stars || 0);
            
            // Показываем уведомление об успешном подключении
            this.showConnectionNotification(true);
            
            return user;
            
        } catch (error) {
            console.error('❌ Ошибка аутентификации:', error);
            this.authenticationFailed = true;
            
            // Устанавливаем статус частичного подключения
            // API доступен, но авторизация не удалась
            this.updateConnectionStatus(CONNECTION_STATUS.PARTIAL);
            
            // Показываем уведомление о проблеме с авторизацией
            this.showConnectionNotification(false);
            
            // Не выбрасываем ошибку, чтобы не блокировать работу приложения
            console.warn('⚠️ Продолжаем работу без авторизации');
        }
    }

    /**
     * Показ уведомления о подключении
     */
    showConnectionNotification(isAuthenticated) {
        let message = '';
        let type = '';
        
        if (isAuthenticated) {
            message = 'Подключено к серверу';
            type = 'success';
        } else if (this.authenticationFailed) {
            message = 'Сервер доступен, но авторизация не удалась';
            type = 'warning';
        } else {
            message = 'Проблемы с подключением к серверу';
            type = 'error';
        }
        
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, type);
        }
        
        // Добавляем индикатор режима
        this.showModeIndicator(isAuthenticated);
    }

    /**
     * Показ индикатора режима
     */
    showModeIndicator(isAuthenticated) {
        // Удаляем существующий индикатор
        const existing = document.querySelector('.mode-indicator');
        if (existing) existing.remove();
        
        // Создаем новый индикатор
        const indicator = document.createElement('div');
        indicator.className = `mode-indicator ${isAuthenticated ? 'online' : 'partial'}`;
        
        if (isAuthenticated) {
            indicator.innerHTML = `
                <span class="indicator-icon">🌐</span>
                <span class="indicator-text">Онлайн режим</span>
            `;
            indicator.style.background = 'rgba(46, 213, 115, 0.9)';
        } else {
            indicator.innerHTML = `
                <span class="indicator-icon">⚠️</span>
                <span class="indicator-text">Частичное подключение</span>
            `;
            indicator.style.background = 'rgba(255, 159, 67, 0.9)';
        }
        
        // Добавляем стили
        indicator.style.cssText += `
            position: fixed;
            top: 10px;
            left: 50%;
            transform: translateX(-50%);
            color: white;
            padding: 8px 16px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            z-index: 1000;
            backdrop-filter: blur(10px);
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            opacity: 0;
            transition: opacity 0.3s ease;
        `;
        
        document.body.appendChild(indicator);
        
        // Анимация появления
        setTimeout(() => {
            indicator.style.opacity = '1';
        }, 100);
        
        // Скрываем через 3 секунды
        setTimeout(() => {
            indicator.style.opacity = '0';
            setTimeout(() => {
                if (indicator.parentNode) {
                    indicator.parentNode.removeChild(indicator);
                }
            }, 300);
        }, 3000);
    }

    /**
     * Обновление статуса соединения
     */
    updateConnectionStatus(newStatus) {
        const oldStatus = this.status;
        this.status = newStatus;
        
        if (oldStatus !== newStatus) {
            console.log(`📊 Статус соединения изменен: ${oldStatus} → ${newStatus}`);
            
            // Отправляем событие изменения статуса
            window.dispatchEvent(new CustomEvent('connectionStatusChanged', {
                detail: { oldStatus, newStatus }
            }));
        }
        
        // Обновляем индикатор в UI
        this.updateConnectionIndicator();
    }

    /**
     * Обновление индикатора соединения в UI
     */
    updateConnectionIndicator() {
        const indicator = document.querySelector('.connection-indicator');
        if (!indicator) return;
        
        // Удаляем все классы статуса
        indicator.classList.remove('checking', 'connected', 'disconnected', 'error', 'authenticating', 'partial');
        
        // Добавляем текущий статус
        indicator.classList.add(this.status);
        
        // Обновляем текст
        const statusTexts = {
            [CONNECTION_STATUS.CHECKING]: 'Проверка соединения...',
            [CONNECTION_STATUS.CONNECTED]: 'Подключено',
            [CONNECTION_STATUS.DISCONNECTED]: 'Отключено',
            [CONNECTION_STATUS.ERROR]: 'Ошибка',
            [CONNECTION_STATUS.AUTHENTICATING]: 'Авторизация...',
            [CONNECTION_STATUS.PARTIAL]: 'Частичное подключение'
        };
        
        const statusText = indicator.querySelector('.status-text');
        if (statusText) {
            statusText.textContent = statusTexts[this.status] || 'Неизвестно';
        }
    }

    /**
     * Запуск мониторинга соединения
     */
    startConnectionMonitoring() {
        if (this.connectionMonitorInterval) {
            clearInterval(this.connectionMonitorInterval);
        }
        
        this.connectionMonitorInterval = setInterval(async () => {
            try {
                await this.checkConnection();
                
                // Если соединение восстановлено, но авторизация была неудачной, пытаемся снова
                if (this.authenticationFailed && this.status !== CONNECTION_STATUS.CONNECTED) {
                    try {
                        await this.authenticate();
                    } catch (error) {
                        console.warn('⚠️ Повторная авторизация не удалась:', error.message);
                    }
                }
                
            } catch (error) {
                console.warn('⚠️ Потеря соединения обнаружена');
                this.handleConnectionLoss();
            }
        }, DETECTOR_CONFIG.CONNECTION_MONITOR_INTERVAL);
        
        console.log('👁️ Мониторинг соединения запущен');
    }

    /**
     * Запуск проверки здоровья
     */
    startHealthCheck() {
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
        }
        
        this.healthCheckInterval = setInterval(async () => {
            try {
                // Проверяем базовую доступность API
                await window.apiClient.checkAvailability();
                
                // Проверяем аутентификацию (только если пользователь был авторизован)
                if (!this.authenticationFailed && window.gameState?.currentUserId) {
                    await window.apiClient.getUser(window.gameState.currentUserId);
                }
                
            } catch (error) {
                console.warn('⚠️ Health check failed:', error);
                this.handleHealthCheckFailure(error);
            }
        }, DETECTOR_CONFIG.HEALTH_CHECK_INTERVAL);
        
        console.log('❤️ Health check запущен');
    }

    /**
     * Обработка потери соединения
     */
    async handleConnectionLoss() {
        this.updateConnectionStatus(CONNECTION_STATUS.DISCONNECTED);
        
        // Показываем уведомление пользователю
        if (typeof window.showNotification === 'function') {
            window.showNotification('Соединение потеряно, попытка восстановления...', 'warning');
        }
        
        // Пытаемся восстановить соединение
        await this.attemptReconnection();
    }

    /**
     * Обработка ошибки health check
     */
    async handleHealthCheckFailure(error) {
        console.error('❌ Health check ошибка:', error);
        
        // Если это критическая ошибка, пытаемся переподключиться
        if (error.message.includes('unauthorized') || error.message.includes('404')) {
            await this.attemptReconnection();
        }
    }

    /**
     * Попытка переподключения
     */
    async attemptReconnection() {
        if (this.retryCount >= DETECTOR_CONFIG.MAX_RETRY_ATTEMPTS) {
            console.error('❌ Превышено максимальное количество попыток переподключения');
            this.handleMaxRetriesReached();
            return;
        }
        
        this.retryCount++;
        console.log(`🔄 Попытка переподключения ${this.retryCount}/${DETECTOR_CONFIG.MAX_RETRY_ATTEMPTS}`);
        
        try {
            // Ждем перед повтором
            await this.delay(DETECTOR_CONFIG.RETRY_INTERVAL);
            
            // Пытаемся переподключиться
            await this.checkConnection();
            
            // Пытаемся заново авторизоваться (если это необходимо)
            if (this.authenticationFailed || !window.gameState?.isUserAuthenticated()) {
                try {
                    await this.authenticate();
                } catch (authError) {
                    console.warn('⚠️ Повторная авторизация не удалась:', authError.message);
                    // Не блокируем работу из-за проблем с авторизацией
                }
            }
            
            // Успешное переподключение
            this.retryCount = 0;
            console.log('✅ Переподключение успешно');
            
            if (typeof window.showNotification === 'function') {
                window.showNotification('Соединение восстановлено', 'success');
            }
            
        } catch (error) {
            console.error(`❌ Попытка переподключения ${this.retryCount} неудачна:`, error);
            
            // Рекурсивно пытаемся снова
            setTimeout(() => {
                this.attemptReconnection();
            }, DETECTOR_CONFIG.RETRY_INTERVAL);
        }
    }

    /**
     * Обработка превышения лимита попыток
     */
    handleMaxRetriesReached() {
        this.updateConnectionStatus(CONNECTION_STATUS.ERROR);
        
        console.error('❌ Не удалось восстановить соединение');
        
        // Показываем критическую ошибку
        if (typeof window.showNotification === 'function') {
            window.showNotification(
                'Не удалось подключиться к серверу. Проверьте интернет-соединение.',
                'error'
            );
        }
        
        // Показываем диалог восстановления
        this.showRecoveryDialog();
    }

    /**
     * Показ диалога восстановления
     */
    showRecoveryDialog() {
        const dialog = document.createElement('div');
        dialog.className = 'recovery-dialog';
        dialog.innerHTML = `
            <div class="recovery-overlay"></div>
            <div class="recovery-content">
                <h3>Проблемы с подключением</h3>
                <p>Не удалось подключиться к серверу</p>
                <div class="recovery-actions">
                    <button onclick="window.location.reload()" class="btn btn-primary">
                        Обновить страницу
                    </button>
                    <button onclick="window.apiDetector.retryConnection()" class="btn btn-secondary">
                        Повторить попытку
                    </button>
                </div>
            </div>
        `;
        
        // Добавляем стили
        dialog.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
        `;
        
        document.body.appendChild(dialog);
    }

    /**
     * Повторная попытка подключения (вызывается из UI)
     */
    async retryConnection() {
        // Удаляем диалог восстановления
        const dialog = document.querySelector('.recovery-dialog');
        if (dialog) {
            dialog.remove();
        }
        
        // Сбрасываем счетчик попыток
        this.retryCount = 0;
        this.authenticationFailed = false;
        
        // Запускаем процесс подключения заново
        try {
            await this.init();
        } catch (error) {
            console.error('❌ Ошибка повторного подключения:', error);
        }
    }

    /**
     * Обработка ошибки инициализации
     */
    handleInitializationError(error) {
        this.updateConnectionStatus(CONNECTION_STATUS.ERROR);
        
        console.error('❌ Критическая ошибка инициализации:', error);
        
        // Проверяем тип ошибки
        if (error.message.includes('API клиент не найден')) {
            // Критическая ошибка - нет API клиента
            this.showCriticalError('API клиент не загружен');
        } else if (error.message.includes('Авторизация не удалась')) {
            // Проблема с авторизацией - не критична
            console.warn('⚠️ Проблема с авторизацией, но API доступен');
            this.updateConnectionStatus(CONNECTION_STATUS.PARTIAL);
        } else {
            // Общая ошибка
            this.showCriticalError(error.message);
        }
    }

    /**
     * Показ критической ошибки
     */
    showCriticalError(message) {
        const errorElement = document.createElement('div');
        errorElement.className = 'critical-error';
        errorElement.innerHTML = `
            <div class="error-content">
                <h3>Ошибка подключения</h3>
                <p>${message}</p>
                <div class="error-actions">
                    <button onclick="window.location.reload()" class="btn btn-primary">
                        Обновить страницу
                    </button>
                    <button onclick="window.apiDetector.retryConnection()" class="btn btn-secondary">
                        Повторить
                    </button>
                </div>
            </div>
        `;
        
        // Добавляем стили для ошибки
        errorElement.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #1a1a1a;
            border: 1px solid #ff4757;
            border-radius: 12px;
            padding: 20px;
            max-width: 300px;
            text-align: center;
            z-index: 10000;
            color: white;
        `;
        
        document.body.appendChild(errorElement);
    }

    /**
     * Остановка всех мониторингов
     */
    stopMonitoring() {
        if (this.connectionMonitorInterval) {
            clearInterval(this.connectionMonitorInterval);
            this.connectionMonitorInterval = null;
        }
        
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
            this.healthCheckInterval = null;
        }
        
        console.log('🛑 Мониторинг остановлен');
    }

    /**
     * Получение статуса соединения
     */
    getConnectionStatus() {
        return {
            status: this.status,
            retryCount: this.retryCount,
            lastSuccessfulConnection: this.lastSuccessfulConnection,
            isConnected: this.status === CONNECTION_STATUS.CONNECTED,
            isPartiallyConnected: this.status === CONNECTION_STATUS.PARTIAL,
            isAuthenticated: window.apiClient?.isAuthenticated() || false,
            authenticationFailed: this.authenticationFailed
        };
    }

    /**
     * Принудительная проверка соединения
     */
    async forceCheck() {
        console.log('🔍 Принудительная проверка соединения...');
        
        try {
            await this.checkConnection();
            
            // Если пользователь не авторизован, пытаемся авторизоваться
            if (!window.apiClient.isAuthenticated() || this.authenticationFailed) {
                try {
                    await this.authenticate();
                } catch (authError) {
                    console.warn('⚠️ Принудительная авторизация не удалась:', authError.message);
                }
            }
            
            return true;
            
        } catch (error) {
            console.error('❌ Ошибка принудительной проверки:', error);
            return false;
        }
    }

    /**
     * Задержка выполнения
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Очистка ресурсов при выгрузке страницы
     */
    cleanup() {
        this.stopMonitoring();
        this.isInitialized = false;
        console.log('🧹 API детектор очищен');
    }
}

// ===================================================================
// УТИЛИТЫ ДЛЯ РАБОТЫ С СОСТОЯНИЕМ СОЕДИНЕНИЯ
// ===================================================================

/**
 * Проверка готовности API
 */
function isAPIReady() {
    return window.apiDetector?.getConnectionStatus().isConnected && 
           window.apiClient?.isAuthenticated();
}

/**
 * Проверка частичной готовности API (сервер доступен)
 */
function isAPIPartiallyReady() {
    const status = window.apiDetector?.getConnectionStatus();
    return status?.isConnected || status?.isPartiallyConnected;
}

/**
 * Ожидание готовности API
 */
function waitForAPIReady(timeout = 10000) {
    return new Promise((resolve, reject) => {
        const checkInterval = 100;
        let elapsed = 0;
        
        const check = () => {
            if (isAPIReady()) {
                resolve(true);
                return;
            }
            
            elapsed += checkInterval;
            
            if (elapsed >= timeout) {
                reject(new Error('Timeout ожидания готовности API'));
                return;
            }
            
            setTimeout(check, checkInterval);
        };
        
        check();
    });
}

/**
 * Выполнение функции когда API готов
 */
async function whenAPIReady(callback, timeout = 10000) {
    try {
        await waitForAPIReady(timeout);
        return await callback();
    } catch (error) {
        console.error('❌ API не готов для выполнения операции:', error);
        throw error;
    }
}

// ===================================================================
// ГЛОБАЛЬНАЯ ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр детектора
window.apiDetector = new APIDetector();

// Автоматическая инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', async () => {
    try {
        console.log('🚀 Запуск API детектора...');
        await window.apiDetector.init();
    } catch (error) {
        console.error('❌ Ошибка запуска API детектора:', error);
        // Не блокируем работу приложения
    }
});

// Очистка при выгрузке страницы
window.addEventListener('beforeunload', () => {
    window.apiDetector?.cleanup();
});

// Обработка изменений статуса сети
window.addEventListener('online', () => {
    console.log('🌐 Сеть восстановлена, проверяем API...');
    window.apiDetector?.forceCheck();
});

window.addEventListener('offline', () => {
    console.log('🔌 Сеть потеряна');
    window.apiDetector?.updateConnectionStatus(CONNECTION_STATUS.DISCONNECTED);
});

// ===================================================================
// ЭКСПОРТЫ
// ===================================================================

// Экспортируем утилиты для использования в других модулях
window.isAPIReady = isAPIReady;
window.isAPIPartiallyReady = isAPIPartiallyReady;
window.waitForAPIReady = waitForAPIReady;
window.whenAPIReady = whenAPIReady;

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        APIDetector,
        CONNECTION_STATUS,
        isAPIReady,
        isAPIPartiallyReady,
        waitForAPIReady,
        whenAPIReady
    };
}

console.log('✅ API Detector загружен (только API режим - ИСПРАВЛЕНО)');